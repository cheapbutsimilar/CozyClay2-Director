import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { actions, poseById } from "../src/director/actions.js";
import { applyCamera, cameras } from "../src/director/cameras.js";
import { lookFields, looks } from "../src/director/looks.js";
import { stageScene, scenes } from "../src/director/scenes.js";
import { createSceneDocument, readSceneDocument, serializeSceneDocument } from "../src/scenes.js";
import { readShotAuthoringDocument } from "../src/shot-authoring.js";
import { compileTakeSource } from "../src/domains/motion/take-source.js";
import { castAimPoint } from "../src/camera-direction.js";
import { copyAuthoredIntent } from "../src/store/authored-intent.js";
import { fovToFocalMm, shotAspectRatio } from "../src/shot.js";
import { referencePrompts } from "../src/ai-reference-export.js";
import { promptFiles } from "../src/ai-reference-pack.js";
import { buildRigModel } from "../src/rig-model.js";
import { applyPose, primeBindPose, applyHipsOffset, POSE_BONES } from "../src/poses.js";
import { Vector3 } from "three";

const cards = [...scenes, ...cameras, ...actions, ...looks];
assert.ok(scenes.length >= 8 && cameras.length >= 16 && actions.length >= 20 && looks.length >= 10);
assert.equal(new Set(cards.map(card => card.id)).size, cards.length);
for (const card of cards) {
	for (const locale of ["en", "ko", "zh"]) assert.ok(card.title[locale]?.trim(), card.id);
	const bytes = readFileSync(new URL(`../public/director/${card.id}.webp`, import.meta.url));
	assert.equal(bytes.toString("ascii", 8, 12), "WEBP", card.id);
}

// Check the convention of the generated bind deltas against the real doll.
// Reversing the quaternion product bends its knees backwards and floats the feet.
const rig = buildRigModel("x-bot-tpose", "doll");
primeBindPose(rig);
const bind = Object.fromEntries(POSE_BONES.map(({ id }) => [id, [0, 0, 0]]));
for (const card of actions) {
	for (const id of card.pair ?? [card.id]) {
		const pose = poseById(id);
		assert.ok(pose.prompt && Object.keys(pose.bones).length >= 4, id);
		applyPose(rig, { ...bind, ...pose.bones });
		applyHipsOffset(rig, pose.rootY);
		const y = name => rig.getObjectByName("mixamorig" + name).getWorldPosition(new Vector3()).y;
		if (id === "guard") {
			assert.ok(y("LeftFoot") < 12 && y("RightFoot") < 12);
			assert.ok(y("LeftHand") > y("Spine2"));
		}
	}
}

function prompts(stage, shots) {
	return referencePrompts({
		...stage, shots, tlFps: 24, shotAspectKey: stage.shotAspect,
		filmback: { sensorId: stage.sensorId, aspectRatio: shotAspectRatio(stage.shotAspect) },
		cameraSubjectsAt: () => stage.characters,
	});
}
for (const template of scenes) {
	const doc = createSceneDocument();
	Object.assign(doc.scenes[0], stageScene(template));
	copyAuthoredIntent(doc);
	const saved = readSceneDocument(serializeSceneDocument(doc));
	assert.equal(saved.dropped, 0);
	const { stage, objects, shotDocument } = saved.document.scenes[0];
	assert.ok(stage.characters.length >= 2 && stage.characters.length <= 3 && objects.length > 2);
	assert.equal(stage.lighting.rim, lookFields(template.look).lighting.rim);
	const { shots, frameCount } = readShotAuthoringDocument(shotDocument).state;
	assert.equal(frameCount, 72);
	assert.equal(shots.length, template.cuts.length);
	for (const [i, shot] of shots.entries()) {
		assert.equal(shot.startFrame, i ? shots[i - 1].endFrame + 1 : 0);
		assert.ok(stage.blocking.cameras.some(c => c.id === shot.cutCameraId));
		assert.deepEqual(shot.subjectIds, stage.characters.map(c => c.id));
	}
	const pack = prompts(stage, shots);
	assert.deepEqual(pack.facts.shots.map(s => s.focalMm), template.cuts.map(c => c.mm));
	if (template.id === "pursuit") {
		assert.deepEqual(pack.facts.cuts, [1, 2]);
		const clips = new Map(stage.characters.map(c => [c.id, compileTakeSource(c.motionTake)]));
		const cast = { characters: stage.characters, clipOf: c => clips.get(c.id) };
		for (const c of stage.characters) {
			assert.equal(clips.get(c.id).frameCount, frameCount);
			const start = castAimPoint(c.id, 0, cast), end = castAimPoint(c.id, 71, cast);
			assert.ok(Math.abs(start.x - c.x) < .05 && Math.abs(start.z - c.z) < .05, "actors start in their own lanes");
			assert.ok(end.z > start.z + 4 && Math.abs(end.x - c.x) < .05, "each runner advances through three cuts");
		}
	}
}
const { stage, shotDocument } = stageScene(scenes[0]);
const actor = stage.characters[0];
for (const camera of cameras) {
	const shot = applyCamera(camera, shotDocument.shots[0], stage.characters);
	assert.equal(shot.id, shotDocument.shots[0].id);
	for (const key of shot.cameraKeys) {
		const { pos, fovDeg, yaw, pitch } = key.framing;
		assert.ok([pos.x, pos.y, pos.z, yaw, pitch].every(Number.isFinite));
		assert.equal(Math.round(fovToFocalMm(fovDeg * Math.PI / 180, "fullFrame", shotAspectRatio(camera.aspect))), camera.mm);
	}
	assert.ok(shot.cameraKeys.every(key => key.id));
	if (camera.id === "whip") assert.equal(shot.cameraKeys[1].frame, 8);
	if (camera.id === "chase") assert.ok(shot.camera.handheld);
	if (camera.id === "ots") assert.deepEqual(shot.subjectIds, [stage.characters[1].id]);
}
const alley = stageScene(scenes[0]);
const trio = stageScene(scenes.find(scene => scene.cast.length === 3)).stage.characters;
const duet = cameras.find(c => c.id === "duet");
const pair = [trio[2], trio[0]];
const twoShot = applyCamera(duet, null, [...pair, trio[1]]);
assert.deepEqual(twoShot.subjectIds, pair.map(c => c.id));
assert.deepEqual(twoShot.cameraKeys[0].framing, applyCamera(duet, null, pair).cameraKeys[0].framing);
const shoulder = applyCamera(cameras.find(c => c.id === "ots"), null, pair);
const { pos, yaw } = shoulder.cameraKeys[0].framing;
const sideways = c => Math.cos(yaw) * (c.x - pos.x) - Math.sin(yaw) * (c.z - pos.z);
assert.ok(sideways(pair[0]) * sideways(pair[1]) < 0, "the near shoulder and the far face straddle the lens axis");
const street = cameras.find(c => c.id === "street");
const throughWall = applyCamera(street, null, [actor]);
const inside = applyCamera(street, null, [actor], [actor], alley.objects);
assert.ok(throughWall.cameraKeys[0].framing.pos.x >= 2.6);
assert.ok(inside.cameraKeys.every(key => Math.abs(key.framing.pos.x) < 2.6));
const dutch = cameras.find(c => c.id === "dutch");
const angle = applyCamera(dutch, null, [actor]);
const moved = applyCamera(dutch, null, [{ ...actor, x: actor.x + 5 }]);
assert.ok(Math.abs(moved.cameraKeys[0].framing.pos.x - angle.cameraKeys[0].framing.pos.x - 5) < 1e-6);
for (const look of looks) {
	const { facts, prompts: text } = prompts({ ...stage, ...lookFields(look.id) }, [angle]);
	for (const model of ["Seedance", "Kling", "NanoBanana"]) {
		for (const fragment of ["28mm", "Dutch roll -17°", look.title.en, actor.pose.prompt]) assert.ok(text[model].includes(fragment), fragment);
	}
	const files = promptFiles(facts, text);
	assert.deepEqual(files.map(f => f.name), ["prompt.txt", "kling.txt", "nanobanana.txt", "scene-facts.json"]);
	assert.deepEqual(JSON.parse(files.at(-1).data), facts);
}
console.log("Director's Library: poses, shot framing, scene round trips, motion, lights and AI prompts passed");
