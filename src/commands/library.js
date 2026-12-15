import { characterCapabilities } from "../character-kind.js";
import { createShot } from "../cuts.js";
import { createStableItemId } from "../stable-items.js";
import { actions, poseById } from "../director/actions.js";
import { applyCamera, cameras } from "../director/cameras.js";
import { looks, lookFields } from "../director/looks.js";
import { scenes, stageScene } from "../director/scenes.js";
import { ko } from "../locale.js";
import { fail } from "./shared.js";

const presets = [...cameras, ...actions, ...looks];
const command = (id, label, choices, properties = {}) => ({
	id, label, description: label, exposure: "ui-only",
	input: { type: "object", properties: { preset: { type: "string", enum: choices.map(c => c.id) }, ...properties },
		required: ["preset"], additionalProperties: false },
});
const scene = { ...command("library.scene", "Open library scene", scenes), kind: "document" };
const preset = { ...command("library.apply", "Apply library preset", presets, {
	targets: { type: "array", items: { type: "string" }, maxItems: 2 },
	shotId: { type: "string" },
}), kind: "mutation", undoDomain: "stage" };
export const declarations = [scene, preset];

function applyPose(card, targets, ports, context) {
	const poses = card.pair ?? [card.id];
	const cast = ports.storeDomain("cast"), motion = ports.storeDomain("motion");
	const first = cast.read().find(c => c.id === targets[0]);
	const result = [];
	for (const [i, id] of poses.entries()) {
		const characterId = targets[i], pose = poseById(id);
		const character = cast.read().find(c => c.id === characterId);
		if (characterId && (!character || !characterCapabilities(character).pose)) fail("TARGET_NOT_READY", "Choose a rigged figure.");
		if (character) {
			const layer = motion.layer(characterId);
			context.run("character.setPose", { characterId, pose, clearMotion: Boolean(layer.take || layer.ikKeys.length || layer.ikPins.length) });
			if (card.pair) {
				const other = cast.read().find(c => c.id === targets[1 - i]);
				const rot = other ? Math.atan2(other.x - character.x, other.z - character.z) * 180 / Math.PI : 90;
				context.run("character.update", { characterId, patch: { rot } });
			}
			result.push(characterId);
		} else {
			const x = i ? (first?.x ?? -.82) + 1.64 : card.pair ? -.82 : 0;
			const createdId = createStableItemId("character");
			context.run("character.add", { character: { id: createdId, x, z: first?.z ?? 0, rot: i ? -90 : card.pair ? 90 : 0, pose } });
			result.push(createdId);
		}
	}
	return result;
}

export function register(registry, ports) {
	registry.register({ ...scene, available: () => Boolean(ports.addSceneDocument) || "The scene editor is not ready.", run({ preset }) {
		const template = scenes.find(row => row.id === preset);
		ports.addSceneDocument({ name: ko(template.title.en, template.title.ko, template.title.zh), ...stageScene(template) });
		const id = ports.state().activeSceneId;
		return ports.afterRender().then(() => ({ affectedIds: [id], summary: template.title.en }));
	} });
	// The bus commits all nested cast, motion and shot changes with the
	// filmback in one history entry, or rolls the whole selection back.
	registry.register({ ...preset, available: () => Boolean(ports.shell) || "The studio is not ready.", run({ preset, targets = [], shotId }, context) {
		const card = presets.find(row => row.id === preset);
		const stage = ports.storeDomain("stage"), shots = ports.storeDomain("shot");
		const rows = shots.read(), current = rows.find(row => row.id === shotId) ?? rows[0];
		const affectedIds = [ports.state().activeSceneId];
		if (actions.includes(card)) affectedIds.push(...applyPose(card, targets, ports, context));
		if (looks.includes(card)) stage.write(before => ({ ...before, ...lookFields(card.id) }));
		let next;
		if (cameras.includes(card)) {
			const ids = [...new Set([...targets, ...ports.shell.characters.map(c => c.id)])];
			const subjects = frame => ports.shell.cameraSubjectsAt({ subjectIds: ids }, frame);
			const row = current ?? createShot(card.title.en, 0, Math.min(71, shots.state().frameCount - 1));
			next = applyCamera(card, row, subjects(row.startFrame), subjects(row.endFrame), ports.shell.sceneObjects);
			stage.write(before => {
				const blocking = before.blocking;
				const framing = next.cameraKeys[0].framing;
				return { ...before, shotAspect: card.aspect, sensorId: "fullFrame", cameraPresetId: card.id,
					...(blocking && next.cutCameraId && { blocking: { ...blocking, cameras: blocking.cameras.map(c =>
						c.id === next.cutCameraId ? { ...c, rollDeg: 0, ...framing } : c) } }) };
			});
		} else if (!current) {
			const end = Math.min(71, shots.state().frameCount - 1);
			if (actions.includes(card)) {
				const camera = cameras.find(c => c.id === (card.pair ? "duet" : "street"));
				const cast = ports.storeDomain("cast").read().filter(c => affectedIds.includes(c.id));
				next = applyCamera(camera, createShot("Shot 1", 0, end), cast);
				stage.write(before => ({ ...before, shotAspect: camera.aspect, sensorId: "fullFrame" }));
			} else {
				const framing = shots.capture();
				if (!framing) fail("TARGET_NOT_READY", "The shot camera is not ready.");
				next = createShot("Shot 1", 0, end, [{ frame: 0, framing }]);
			}
		}
		if (next) {
			context.run("shot.replace", { shots: current ? rows.map(row => row.id === current.id ? next : row) : [next] });
			affectedIds.push(next.id);
		}
		return { affectedIds, summary: card.title.en };
	} });
}
