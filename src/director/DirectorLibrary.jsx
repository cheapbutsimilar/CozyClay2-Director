import { useEffect, useRef, useState } from "react";
import { FiArrowRight, FiCheck, FiFilm, FiPause, FiPlay, FiSearch, FiSquare, FiX } from "react-icons/fi";
import { ko, LOCALE } from "../locale.js";
import { isEffectivelyHidden } from "../object-hidden.js";
import { characterCapabilities } from "../character-kind.js";
import { useStudioShell } from "../shell/studio-shell-context.js";
import { fovToFocalMm } from "../shot.js";
import { scenes } from "./scenes.js";
import { actions } from "./actions.js";
import { cameras } from "./cameras.js";
import { looks } from "./looks.js";
import References from "./References.jsx";
import "./library.css";

const categories = [
	[ko("Scenes", "장면", "场景"), scenes],
	[ko("Camera", "카메라", "镜头"), cameras],
	[ko("Poses", "포즈", "姿势"), actions],
	[ko("Looks", "조명", "灯光"), looks],
];
const groups = {
	combat: ko("Combat", "액션", "动作"), move: ko("Movement", "이동", "移动"),
	talk: ko("Dialogue", "대화", "对话"), rest: ko("Rest", "휴식", "休息"),
};
function badge(card) {
	if (card.cast) {
		const n = card.cast.length, shots = card.cuts.length;
		return ko(`${n} actors · ${shots} shot${shots > 1 ? "s" : ""}`, `${n}인 · ${shots}샷`, `${n}人 · ${shots}镜头`);
	}
	return card.group ? groups[card.group] : card.mm ? `${card.mm}mm · ${card.aspect}` : null;
}
const words = card => [card.id, ...Object.values(card.title), card.tags, card.group, card.look, card.cast?.map(c => c.subject).join(" "), badge(card)].join(" ").toLowerCase();

function PreviewBar({ onClose }) {
	const shell = useStudioShell();
	const { shots, activeShot, tlPlaying, shotAspectKey, filmback, scenes: list, activeSceneId } = shell;
	const current = activeShot ?? shots[0];
	const lens = current?.cameraKeys[0]?.framing.fovDeg;
	const mm = lens && Math.round(fovToFocalMm(lens * Math.PI / 180, filmback.sensorId, filmback.aspectRatio));
	const play = () => {
		if (!tlPlaying) shell.setTlFrame(shots[0].startFrame);
		shell.setTlPlaying(!tlPlaying);
	};
	return <header className="director-bar">
		<strong>{list.find(s => s.id === activeSceneId)?.name}</strong>
		<span>{mm ? `${mm}mm · ` : ""}{shotAspectKey}</span>
		{shots.length > 1 && <select aria-label={ko("Shot", "샷", "镜头")} value={current.id} onChange={e => {
			shell.setTlPlaying(false);
			shell.setTlFrame(shots.find(row => row.id === e.target.value).startFrame);
		}}>{shots.map(row => <option key={row.id} value={row.id}>{row.name}</option>)}</select>}
		<button type="button" className="director-play" disabled={!shots.length} onClick={play}
			aria-label={tlPlaying ? ko("Pause", "일시 정지", "暂停") : ko("Play sequence", "시퀀스 재생", "播放序列")}>
			{tlPlaying ? <FiPause /> : <FiPlay />}</button>
		<button type="button" className="director-edit" onClick={() => onClose()}>{ko("Edit in studio", "스튜디오에서 편집", "进入工作室")} <FiArrowRight /></button>
	</header>;
}

export default function DirectorLibrary({ initial, onClose }) {
	const shell = useStudioShell();
	const [category, setCategory] = useState(0), [query, setQuery] = useState("");
	const [sceneId, setSceneId] = useState(initial), [actor, setActor] = useState(null);
	const [partnerId, setPartnerId] = useState(null);
	const [busy, setBusy] = useState(false);
	const search = useRef(null), { manualCameraOverrideRef } = shell;
	const entries = categories[category][1];
	const terms = query.trim().toLowerCase().replaceAll("#", "").split(/\s+/);
	const rows = entries.filter(card => terms.every(term => words(card).includes(term)));
	const cast = shell.characters.filter(c => !isEffectivelyHidden(c, shell.sceneObjects, shell.characters));
	const target = cast.find(c => c.id === (actor ?? shell.activeChar?.id)) ?? cast[0];
	const partners = cast.filter(c => c !== target);
	const partner = partners.find(c => c.id === partnerId) ?? partners[0];
	const targets = [target, partner].filter(Boolean);
	const actorName = c => c.subject || `${ko("Character", "캐릭터", "角色")} ${cast.indexOf(c) + 1}`;
	const posing = entries === actions;
	const selected = entries === scenes ? sceneId : entries === looks ? looks.find(row => row.lighting.rim === shell.lighting.rim)?.id
		: posing ? (targets[0]?.pose?.id === "guard" && targets[1]?.pose?.id === "recoil" ? "standoff" : target?.pose?.id)
			: shell.cameraPresetId;
	const rigged = c => characterCapabilities(c).pose;
	const tabs = useRef(null);
	useEffect(() => { tabs.current?.firstElementChild?.focus({ preventScroll: true }); }, []);
	useEffect(() => {
		const key = event => {
			if (document.querySelector("dialog[open],.ai-reference-ask")) return;
			if (event.key === "Escape") {
				event.stopImmediatePropagation();
				if (query) { event.preventDefault(); setQuery(""); }
				else onClose();
			} else if (event.key === "/" && event.target !== search.current) {
				event.preventDefault();
				search.current?.focus();
			}
		};
		window.addEventListener("keydown", key, true);
		return () => window.removeEventListener("keydown", key, true);
	}, [query, onClose]);
	async function apply(card) {
		if (busy) return;
		setBusy(true);
		shell.setTlPlaying(false);
		try {
			const scene = Boolean(card.cast);
			const response = await shell.runStudioAction(scene ? "library.scene" : "library.apply", {
				preset: card.id, ...(!scene && { targets: targets.map(c => c.id), ...(shell.activeShot && { shotId: shell.activeShot.id }) }),
			}, true);
			if (!response?.ok) throw new Error(response?.message ?? ko("Preset unavailable", "적용할 수 없어요", "预设不可用"));
			manualCameraOverrideRef.current = false;
			if (scene) { setActor(null); setPartnerId(null); setSceneId(card.id); }
			const frame = scene ? 0 : shell.activeShot?.startFrame ?? shell.shots[0]?.startFrame ?? 0;
			shell.setTlFrame(frame + (card.id === "whip" ? Math.min(8, (shell.activeShot?.endFrame ?? 8) - frame) : 0));
			shell.enterShotLook();
		} catch (error) { shell.setToast(error.message); }
		finally { setBusy(false); }
	}
	const blank = async () => {
		if (busy) return;
		setBusy(true);
		shell.setTlPlaying(false);
		try {
			if (await shell.runStudioAction("scene.create")) { onClose(true); shell.selectWorkflowMode("scene"); }
		} catch (error) { shell.setToast(error.message); }
		finally { setBusy(false); }
	};
	function switchTab(i) { setCategory(i); setQuery(""); }
	const sample = ko("Load sample scene", "샘플 장면 열기", "加载示例场景");
	const keep = ko("Opens a new scene in this project. Your current scene stays in the Outliner.", "새 장면으로 열립니다. 기존 장면은 아웃라이너에 남아요.", "在项目中打开新场景，保留原场景。");
	return <div className="director" role="region" aria-label={ko("Director’s Library", "감독 라이브러리", "导演库")}
		onKeyDown={e => { if (!e.metaKey && !e.ctrlKey) e.stopPropagation(); }}>
		<aside className="director-shelf">
			<div className="director-head"><FiFilm /><h2>{ko("Director’s Library", "감독 라이브러리", "导演库")}</h2>
				<button type="button" aria-label={ko("Close", "닫기", "关闭")} onClick={() => onClose()}><FiX /></button>
			</div>
			<div className="director-tabs" ref={tabs} role="tablist" aria-label={ko("Presets", "프리셋", "预设")}
				onKeyDown={e => {
					if (!["ArrowLeft", "ArrowRight", "Home", "End"].includes(e.key)) return;
					e.preventDefault();
					const index = e.key === "Home" ? 0 : e.key === "End" ? 3 : (category + (e.key === "ArrowRight" ? 1 : 3)) % 4;
					switchTab(index);
					tabs.current.children[index].focus();
				}}>
				{categories.map(([name], i) => <button type="button" key={name} role="tab" aria-selected={i === category}
					id={`director-tab-${i}`} aria-controls="director-cards" tabIndex={i === category ? 0 : -1} onClick={() => switchTab(i)}>{name}</button>)}
			</div>
			<label className="director-search"><FiSearch /><input type="search" value={query} ref={search} onChange={e => setQuery(e.target.value)}
				onKeyDown={e => {
					if (e.key === "Enter" && !e.nativeEvent.isComposing && rows.length) {
						e.preventDefault();
						document.querySelector(".director-card:enabled")?.click();
					}
				}}
				placeholder={ko("Search names or tags", "이름 또는 태그 검색", "搜索名称或标签")} /><kbd>/</kbd></label>
			{(posing || entries === cameras) && target && <div className="director-cast">
				<label htmlFor="director-subject">{ko("Subject", "대상", "主体")}</label>
				<select id="director-subject" value={target.id} onChange={e => setActor(e.target.value)}>
					{cast.map(c => <option key={c.id} value={c.id}>{actorName(c)}</option>)}
				</select>
				{partners.length > 1 && <><label htmlFor="director-partner">{ko("Partner", "상대", "搭档")}</label>
					<select id="director-partner" value={partner.id} onChange={e => setPartnerId(e.target.value)}>
						{partners.map(c => <option key={c.id} value={c.id}>{actorName(c)}</option>)}
					</select></>}
			</div>}
			{posing && target && (!rigged(target) || shell.sceneCast.clipOf(target) || target.ikEdits) &&
				<small>{!rigged(target) ? ko("Select a rigged figure", "관절이 있는 인형을 선택하세요", "选择带骨骼的人偶") : ko("Applying replaces this figure’s motion. Undo restores it.", "적용하면 이 인물의 동작이 교체됩니다. 실행 취소로 복원하세요.", "替换此人物的动作，可撤销。")}</small>}
			<div key={category + query} id="director-cards" className="director-grid" role="tabpanel" aria-labelledby={`director-tab-${category}`}>
				{rows.map(card => <button type="button" className="director-card" key={card.id} data-preset={card.id}
					disabled={busy || (posing && !targets.slice(0, card.pair ? 2 : 1).every(rigged))}
					title={card.cast ? keep : card.title[LOCALE]} aria-pressed={selected === card.id} onClick={() => apply(card)}>
					<span className="director-image" data-frame={card.aspect}>
						<img src={`${import.meta.env.BASE_URL}director/${card.id}.webp`} alt="" loading="lazy" />
						{selected === card.id && <i><FiCheck /></i>}
						{badge(card) && <small>{badge(card)}</small>}
					</span>
					<b>{card.title[LOCALE]}</b>
				</button>)}
				{!rows.length && <p>{ko("No matches", "검색 결과 없음", "没有匹配项")}</p>}
			</div>
			<footer><button type="button" title={keep} disabled={busy} onClick={() => apply(scenes[0])}><FiFilm />{sample}</button>
				<button type="button" title={keep} disabled={busy} onClick={blank}><FiSquare />{ko("Blank stage", "빈 무대", "空白舞台")}</button></footer>
		</aside>
		<PreviewBar onClose={onClose} />
		<References />
	</div>;
}
