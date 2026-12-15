import { createKeyLight, normalizeLighting } from "../stage-lighting.js";

function look(id, title, tags, sky, skyTop, [x, y, z, color, intensity], rim, [hemiSky, ambient, fill, fog, shadowSoftness]) {
	const keyLight = createKeyLight({ x, y, z, intensity, color });
	const lighting = normalizeLighting({ sky, skyTop, ambient, hemiSky, hemiGround: sky, fill, fog, shadowSoftness, rim });
	return { id, title, tags, lighting, keyLight };
}

export const looks = [
	look("neon", { en: "Cyberpunk Neon Split", ko: "네온 스플릿", zh: "赛博霓虹" }, "night blue magenta",
		"#482657", "#090820", [6, 4, 4, "#49ddff", 2.9], "#ff287c", ["#8196ef", .56, 1.5, .92, .25]),
	look("gold", { en: "Golden Hour Silhouette", ko: "골든아워 실루엣", zh: "黄金时刻剪影" }, "sunset orange warm",
		"#ffac57", "#af5468", [5, 2.1, -8, "#ffa43c", 3.5], "#ffdf82", ["#ffb580", .28, .35, .85, .3]),
	look("noir", { en: "Noir Hard Rim", ko: "누아르 림 라이트", zh: "黑色电影轮廓光" }, "mono dark hard shadow",
		"#282d39", "#02050a", [-6, 5, -6, "#ecf6ff", 3.8], "#c9e6ff", ["#becfea", .24, .48, .9, 0]),
	look("cloud", { en: "Overcast Flat Daylight", ko: "흐린 날 자연광", zh: "阴天漫射光" }, "day soft grey",
		"#d0d7df", "#929caa", [1, 12, 4, "#e8ecf2", .68], "#ebfcff", ["#e2eeff", 2.45, 1.6, .58, 1]),
	look("fluoro", { en: "Fluorescent Corridor", ko: "형광등 복도", zh: "荧光走廊" }, "cold green hospital",
		"#63938c", "#173232", [1, 10, 1, "#caffdf", 2.4], "#69ffff", ["#64aca2", .9, .86, .89, .75]),
	look("alert", { en: "Red Alert Emergency", ko: "비상 경보", zh: "红色警报" }, "red danger",
		"#8a1e1c", "#1b0507", [-7, 3, 4, "#ff3021", 3.8], "#ff662e", ["#f84641", .56, 1, .95, .12]),
	look("moon", { en: "Blue Moonlight", ko: "푸른 달빛", zh: "蓝色月光" }, "night cool",
		"#273f72", "#071028", [4, 7, -6, "#80adff", 2.3], "#6499ff", ["#4a65b5", .75, .88, .8, .4]),
	look("cafe", { en: "Tungsten Interior", ko: "텅스텐 실내", zh: "钨丝灯室内" }, "warm cafe orange",
		"#ba7950", "#40242a", [-4, 7, 5, "#ffcb81", 2.1], "#ffc563", ["#ffd4a7", .98, .95, .6, .54]),
	look("dawn", { en: "Lavender Dawn", ko: "라벤더 새벽", zh: "紫色黎明" }, "mist violet sunrise",
		"#f8b4b7", "#7052b8", [6, 4, -3, "#ffa4ba", 2.6], "#b49aff", ["#b198ff", 1.36, .85, .95, .85]),
	look("sun", { en: "Desert High Sun", ko: "사막의 한낮", zh: "沙漠烈日" }, "day bright yellow",
		"#ffe2b5", "#5ebfe0", [5, 11, 5, "#fff1bd", 3.3], "#ffd795", ["#c4e5ff", 1.1, .6, .66, .05]),
];

export function lookFields(id) {
	const { keyLight, lighting } = looks.find(item => item.id === id);
	return { keyLight, lighting };
}
