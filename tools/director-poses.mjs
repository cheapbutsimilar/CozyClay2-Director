// Regenerate the small, editable pose cards. The demo clips themselves are
// development assets and are intentionally pruned from the published app.
import { readFileSync, writeFileSync } from "node:fs";
import { Euler, Quaternion, Vector3 } from "three";
import rig from "../src/motion3/rigs/x-bot-tpose.json" with { type: "json" };
import { POSE_BONES } from "../src/poses.js";
import { clipTrack } from "../src/lowvis/studio/take.js";
import { poseJs } from "../src/motion3/compiler/pose.js";
import { createSkeleton, toLocal } from "../src/motion3/compiler/skeleton.js";
import { jog } from "../src/lowvis/engine-m3/author.js";
import { poseChannels } from "../src/motion3/poses.js";

const sk = createSkeleton(rig);
const round = x => +x.toFixed(5);
function bindDeltas({ quats, hips }, heading = 0) {
	const bones = {};
	for (const { id, bone } of POSE_BONES) {
		const i = sk.index[bone.replace("mixamorig", "")];
		const q = new Quaternion(...quats[i]);
		if (id === "hips") q.premultiply(new Quaternion().setFromAxisAngle(new Vector3(0, 1, 0), -heading * Math.PI / 180));
		q.multiply(new Quaternion(...rig.bones[i].localQuat).invert()).normalize();
		const angles = new Euler().setFromQuaternion(q).toArray().slice(0, 3).map(round);
		if (angles.some(Boolean)) bones[id] = angles;
	}
	return { bones, rootY: round(100 * (hips[1] - sk.restWorldPos[sk.index.Hips][1])) };
}

function frame(file, index, heading = 0) {
	const clip = JSON.parse(readFileSync(new URL(`../public/lowvis/clips/${file}.json`, import.meta.url)));
	const { hips, rot } = clipTrack(clip, 0);
	const quats = sk.names.map((_, i) => {
		const at = (index * sk.names.length + i) * 4;
		return rot.slice(at, at + 4);
	});
	return bindDeltas({ quats, hips: hips.slice(index * 3) }, heading);
}

function stance(name, set, left, right) {
	const c = { ...poseChannels(name, sk), ...set, armw_l: +!!left, armw_r: +!!right };
	const { s } = poseJs(sk, c, { handTarget: side => side === "l" ? left : right });
	return bindDeltas(toLocal(sk, s));
}

const poses = {
	guard: stance("ready", { spine_yaw: -24, head_yaw: 24 }, [.18, 1.47, .44], [-.18, 1.46, .28]),
	dash: stance("lunge", { spine_pitch: 37, head_pitch: -24, aswing_l: -58, abend_l: 26, aswing_r: 88, abend_r: 83 }),
	draw: stance("ready", { spine_yaw: 30, head_yaw: -40, head_pitch: 13 }, [.25, 1.02, .09], [.18, 1.04, .3]),
	ambush: stance("crouch", { spine_yaw: 32, head_yaw: 46 }, [.45, 1.08, .28], [-.18, .75, .39]),
	brace: stance("lunge", { spine_pitch: 14 }, [.22, 1.12, .67], [-.27, 1.15, .66]),
	kneel: stance("kneel_one", { spine_pitch: 12, head_pitch: -18 }, [.15, .63, .37], [-.3, .47, .24]),
	lean: stance("stand", { spine_pitch: 18, head_pitch: -12, head_yaw: 12 }, [.22, 1.1, .44], [-.19, 1.19, .51]),
	listen: stance("stand", { spine_roll: 5, head_roll: 12, head_yaw: -8, aswing_r: -22 }, [.16, 1.58, .16]),
	point: stance("stand", { spine_yaw: -20, head_yaw: 18 }, [.27, .97, -.12], [-.34, 1.55, .64]),
	exhausted: stance("sit_floor", { spine_pitch: 28, head_pitch: 33 }, [.22, .21, .45], [-.29, .2, .44]),
	recoil: stance("ready", { spine_pitch: -22, head_pitch: -17 }, [.28, 1.51, .27], [-.42, 1.32, .27]),
	reach: stance("stand", { spine_roll: -10, head_pitch: -32 }, [.38, 2.08, .22], [-.35, 1, -.18]),
	bow: stance("stand", { spine_pitch: 52, head_pitch: 12, aswing_l: 20, aswing_r: 20 }),
	walk: frame("simple/locomotion", 105),
	sprint: stance("lunge", { root: [0, .95, 0], spine_pitch: 23, head_pitch: -17, foot_l: [.13, .41, .24], foot_r: [-.09, .15, -.31], aswing_l: -46, abend_l: 75, aswing_r: 48, abend_r: 103 }),
	sit: frame("simple/sit", 131, 180),
	rest: frame("simple/sit", 362),
	kick: frame("cc-free/kick", 141),
	wave: frame("pi/wave", 135),
	push: frame("pi/push", 101),
};
writeFileSync(new URL("../src/director/poses.json", import.meta.url),
	"{\n" + Object.entries(poses).map(([key, pose]) => `\t"${key}": ${JSON.stringify(pose)}`).join(",\n") + "\n}\n");

// Two offset strides in the tracking sequence. Keep ordinary editable keys
// rather than the dense source clips or a runtime dependency on demo code.
const body = { hipsY: sk.restWorldPos[sk.index.Hips][1], ankleY: sk.restWorldPos[sk.index.LeftFoot][1] };
const stride = jog(body, { f0: 0, f1: 71, from: [0, 0], to: [0, 4.4], h: 0, steps: 10, lean: 16 });
// Start mid-stride, with the left leg already swinging through.
Object.assign(stride[0].set, { pitch: 14, head_pitch: -9, foot_l: [.08, .31, -.42], fpitch_l: 42,
	aswing_l: 27, aswing_r: -26, abend_l: 76, abend_r: 71 });
writeFileSync(new URL("../src/director/stride.json", import.meta.url), JSON.stringify(stride, (_, v) => typeof v === "number" ? round(v) : v) + "\n");
