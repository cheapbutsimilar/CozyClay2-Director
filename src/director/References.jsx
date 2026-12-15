import { useEffect, useRef, useState } from "react";
import { FiCheck, FiCopy, FiDownload, FiMaximize2 } from "react-icons/fi";
import { ko } from "../locale.js";
import { useStudioShell } from "../shell/studio-shell-context.js";
import { referencePrompts } from "../ai-reference-export.js";
import { promptFiles } from "../ai-reference-pack.js";
import { buildZip } from "../zip-store.js";
import { saveExport } from "../export-workspace.js";
import { capturePasses } from "./passes.js";

const labels = {
	beauty: ko("Camera", "카메라", "相机"),
	depth: ko("Depth", "뎁스", "深度"),
	normal: ko("Normal", "노멀", "法线"),
	silhouette: ko("Silhouette", "실루엣", "剪影"),
	edge: ko("Edge", "윤곽선", "边缘"),
};

function useReferences() {
	const shell = useStudioShell();
	const latest = useRef(shell);
	useEffect(() => { latest.current = shell; });
	const [result, setResult] = useState(null);
	const { referenceFrame, shots, tlPlaying } = shell;
	useEffect(() => {
		if (!shots.length || tlPlaying) return;
		return referenceFrame.request(() => {
			const state = latest.current;
			try {
				const images = capturePasses(state);
				if (!images) throw new Error(ko("Camera unavailable", "카메라를 사용할 수 없어요", "相机不可用"));
				setResult({ ...referencePrompts(state), images, referenceFrame });
			} catch (error) {
				setResult({ error: error.message, referenceFrame });
			}
		});
	}, [referenceFrame, shots, tlPlaying]);
	return !tlPlaying && result?.referenceFrame === referenceFrame ? result : null;
}

async function savePack({ images, prompts, facts }) {
	const files = promptFiles(facts, prompts);
	for (const [name, url] of Object.entries(images)) {
		files.push({ name: name + ".png", data: Uint8Array.from(atob(url.split(",")[1]), c => c.charCodeAt(0)) });
	}
	const bytes = buildZip(files);
	await saveExport(new Blob([bytes], { type: "application/zip" }), "director-reference.zip");
}

export default function References() {
	const { setToast, shots, tlPlaying, activeShot, exportAiReference } = useStudioShell();
	const reference = useReferences();
	const [model, setModel] = useState("Seedance");
	const [pass, setPass] = useState("beauty");
	const [copied, setCopied] = useState(null);
	const dialog = useRef(null);
	const prompt = reference?.prompts?.[model];
	const shot = reference?.facts?.shots[shots.indexOf(activeShot)] ?? reference?.facts?.shots[0];
	const copy = async () => {
		try { await navigator.clipboard.writeText(prompt); setCopied(prompt); }
		catch { dialog.current.showModal(); }
	};
	const pending = !shots.length ? ko("Load a scene or choose a preset", "장면이나 프리셋을 선택하세요", "选择场景或预设")
		: tlPlaying ? ko("Pause to update", "일시 정지하면 갱신됩니다", "暂停后更新") : ko("Rendering…", "렌더링 중…", "渲染中…");
	return <>
		{pass !== "beauty" && reference?.images && <button type="button" className="director-enlarged" onClick={() => setPass("beauty")}>
			<img src={reference.images[pass]} alt={labels[pass]} /><span>{labels.beauty} ↩</span>
		</button>}
		<section className="director-refs">
			<div className="director-passes">
				<div className="director-section"><strong>{ko("Render passes", "렌더 패스", "渲染通道")}</strong>
					<button type="button" disabled={!prompt} onClick={() => savePack(reference).catch(error => setToast(error.message))}>
						<FiDownload /> {ko("Frames + prompts", "프레임 + 프롬프트", "画面与提示词")} .zip</button>
				</div>
				<div className="director-plates">
					{Object.entries(labels).map(([id, label]) => <button type="button" key={id} disabled={!prompt}
						aria-pressed={pass === id} onClick={() => setPass(pass === id ? "beauty" : id)} data-pass={id}>
						{reference?.images ? <img src={reference.images[id]} alt="" /> : <i />}{label}
					</button>)}
				</div>
			</div>
			<div className="director-prompts">
				<div className="director-section">
					<strong>{ko("AI prompt", "AI 프롬프트", "AI 提示词")}</strong>
					<select aria-label={ko("Model", "모델", "模型")} value={model} onChange={e => setModel(e.target.value)}>
						{["Seedance", "Kling", "NanoBanana"].map(name => <option key={name}>{name}</option>)}
					</select>
					<button type="button" onClick={copy} disabled={!prompt}>{copied === prompt ? <FiCheck /> : <FiCopy />}{ko("Copy", "복사", "复制")}</button>
				</div>
				<button type="button" className="director-prompt" title={prompt} disabled={!prompt} onClick={() => dialog.current.showModal()}>
					{prompt && shot ? <><span>{shot.focalMm && `${shot.focalMm}mm · `}{model === "NanoBanana" ? `Still frame ${shot.index}` : shot.camera}</span>
						<span>{reference.summary}</span><FiMaximize2 /></> : reference?.error ?? pending}
				</button>
				<button type="button" disabled={!prompt} className="director-video" onClick={exportAiReference}>{ko("Export video reference", "영상 레퍼런스 내보내기", "导出视频参考")}</button>
			</div>
		</section>
		<dialog className="director-dialog" ref={dialog}>
			<div className="director-section"><strong>{model}</strong><button type="button" onClick={copy}><FiCopy />{ko("Copy", "복사", "复制")}</button>
				<button type="button" onClick={() => dialog.current.close()}>{ko("Close", "닫기", "关闭")}</button></div>
			<textarea aria-label={model} readOnly value={prompt ?? ""} onFocus={e => e.target.select()} />
		</dialog>
	</>;
}
