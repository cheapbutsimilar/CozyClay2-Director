import { useEffect, useMemo } from "react";
import { useFrame, useThree } from "@react-three/fiber";

// The editing UI and the Canvas commit in separate React roots. A timer or
// two browser paints can still see the previous cast and camera. Rendezvous
// only on the frame that belongs to this exact stage snapshot.
function frameRequest() {
	let pending = null, invalidate = null;
	return {
		mount(draw) {
			invalidate = draw;
			if (pending) draw();
			return () => { invalidate = null; };
		},
		request(read) {
			pending = read;
			invalidate?.();
			return () => { if (pending === read) pending = null; };
		},
		afterRender() {
			if (!invalidate || !pending) return;
			const read = pending;
			pending = null;
			read();
		},
	};
}

export function useReferenceFrame({ activeSceneId, characters, shots, sceneObjects, lighting, keyLight, shotAspectKey, rigs, motion, style, environment, tlFrame, tlPlaying }) {
	// Replacing a request on these changes invalidates the old thumbnails
	// and coalesces intermediate updates while a scene's rigs mount.
	return useMemo(() => frameRequest(),
		[activeSceneId, characters, shots, sceneObjects, lighting, keyLight, shotAspectKey, rigs, motion, style, environment, tlFrame, tlPlaying]); // eslint-disable-line react-hooks/exhaustive-deps
}

export default function DirectorFrame({ frame }) {
	const invalidate = useThree(state => state.invalidate);
	useEffect(() => frame.mount(invalidate), [frame, invalidate]);
	// MoveRig, playback and DualRender (priority 1) have all finished.
	useFrame(() => frame.afterRender(), 2);
	return null;
}
