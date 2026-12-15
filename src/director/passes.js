import { Color, MeshBasicMaterial } from "three";
import { renderPass } from "../render-passes.js";

// A visible cast matte. Scenery still writes depth in black, so a figure
// behind the counter is only white where the shot can actually see it.
function silhouette(capture) {
	const { scene } = capture;
	const background = scene.background, previous = scene.overrideMaterial;
	const black = new MeshBasicMaterial({ color: 0, fog: false });
	const white = new MeshBasicMaterial({ color: 0xffffff, fog: false });
	white.allowOverride = false;
	const hidden = [], restored = [];
	try {
		scene.background = new Color(0);
		scene.overrideMaterial = black;
		scene.traverseVisible(node => {
			if (node.userData.beautyOnly) {
				hidden.push(node);
				node.visible = false;
			} else if (node.isMesh) {
				let root = node;
				while (root && !root.userData.characterPick) root = root.parent;
				if (root) {
					restored.push([node, node.material]);
					node.material = white;
				}
			}
		});
		return capture.render();
	} finally {
		for (const [node, material] of restored) node.material = material;
		for (const node of hidden) node.visible = true;
		scene.background = background;
		scene.overrideMaterial = previous;
		black.dispose();
		white.dispose();
	}
}

// Discontinuities in surface orientation catch creases. Depth catches
// overlapping faces even when the two surfaces have identical normals.
function edges(depth, normal, width) {
	const out = new Uint8Array(depth.length);
	const difference = (i, j) => Math.max(Math.abs(depth[i] - depth[j]) * 4,
		Math.abs(normal[i] - normal[j]), Math.abs(normal[i + 1] - normal[j + 1]), Math.abs(normal[i + 2] - normal[j + 2]));
	for (let i = 0; i < depth.length; i += 4) {
		const d = Math.max(i % (4 * width) ? difference(i, i - 4) : 0, i >= width * 4 ? difference(i, i - width * 4) : 0);
		out[i] = out[i + 1] = out[i + 2] = Math.min(255, Math.max(0, (d - 16) * 7));
		out[i + 3] = 255;
	}
	return out;
}

export function capturePasses({ captureRef, shotCamRef, bufferToPng, shotOutput }, size = 448) {
	const rig = captureRef.current, camera = shotCamRef.current;
	if (!rig || !camera) return null;
	const width = Math.min(size, Math.round(size * shotOutput.aspect)), height = Math.round(width / shotOutput.aspect);
	const output = { width, height }, capture = rig.createExportCapture(output);
	try {
		// CaptureRig reuses its byte buffer for the next draw.
		const beauty = bufferToPng(capture.render(), output);
		const depth = renderPass(capture, rig.scene, camera, "depth", null, { depthCurve: "log", depthRange: { near: .45, far: 22 } })?.slice();
		const normal = renderPass(capture, rig.scene, camera, "normal")?.slice();
		const mask = silhouette(capture);
		if (!depth || !normal || !mask) return null;
		const png = pixels => bufferToPng(pixels, output);
		return { beauty, depth: png(depth), normal: png(normal), silhouette: png(mask), edge: png(edges(depth, normal, width)) };
	} finally {
		capture.dispose();
	}
}
