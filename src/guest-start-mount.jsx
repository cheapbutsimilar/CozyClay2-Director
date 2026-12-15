// First opens use the editable showcase after the hosted language chooser.
// Explicit tour launches and hosts opting out of starter figures keep their own entry flow.
import { useContext, useEffect, useRef, useState } from "react";
import { AppContext, useBus } from "./app-context.js";
import TutorialLanguage from "./camera-tutorial-language.jsx";
import { firstOpen, guestStart, holdFirstOpen } from "./guest-start.js";
import { ko, localeChosen } from "./locale.js";
import { useStudioShell } from "./shell/studio-shell-context.js";
import { useLibrary } from "./director/context.js";
import { starterFigureOff, useStarterFigure } from "./starter-figure.js";
import FirstStepCard from "./first-step-card.jsx";
import { firstStepDone, shouldShowFirstStep } from "./first-step.js";
import StudioTour from "./studio-tour.jsx";

export default function GuestStart() {
	const director = useLibrary();
	const { run } = useBus(), shell = useStudioShell(), app = useContext(AppContext), started = useRef(false), tourStage = useRef(false);
	// The showcase and tour supply their own cast. Later projects keep the starter figure.
	useStarterFigure(tourStage);
	// What this load is, read once as the Studio mounts (a playground page has its own scene). The Studio stores its
	// still-empty scene 400 ms later, and a guest answers the language question after that: the first open is marked as
	// begun (guest-start.js), so it is still one when the answer comes and after the reload another language makes.
	const [first] = useState(() => {
		const open = !app?.shared?.playgroundMode && firstOpen(), guest = open && guestStart();
		if (open) holdFirstOpen(true);
		return { open, guest };
	});
	const [tutorial, setTutorial] = useState(first.guest);
	const [firstStep, setFirstStep] = useState(() => !firstStepDone());
	// The language comes first: choosing another one reloads the page, and the guest project must not exist yet
	// then, or the reload would resume it with no tutorial. A visitor who chose before goes straight in.
	const [language, setLanguage] = useState(localeChosen);
	const [ready, setReady] = useState(false);
	useEffect(() => {
		// a guest waits for the language, any other first open starts at once
		const { open, guest } = first;
		if (started.current || !open || (guest && !language)) return;
		started.current = true;
		// Keep the guided tour available for explicit tutorial launches.
		const showcase = director && !starterFigureOff() && !new URLSearchParams(location.search).has("tour");
		tourStage.current = guest || showcase;
		void (async () => {
			const receipt = await run("project.new", { name: ko("Untitled Project", "제목 없는 프로젝트", "未命名项目") });
			if (!receipt?.ok) return setTutorial(false);
			holdFirstOpen(false);
			if (showcase) {
				setTutorial(false);
				const sample = await run("library.scene", { preset: "alley" });
				if (sample?.ok) { setFirstStep(false); director.open("alley"); }
				else shell.setToast(sample.message);
			}
			setReady(true);
		})();
	}, [language]); // eslint-disable-line react-hooks/exhaustive-deps -- once, when the language is settled
	if (director?.library) return null;
	if (!tutorial) return firstStep && shouldShowFirstStep({ firstOpen: first.open, guest: first.guest, done: false, castCount: shell?.characters?.length ?? 0 }) ? <FirstStepCard onClose={() => setFirstStep(false)} /> : null;
	if (!language) return <TutorialLanguage onChosen={() => setLanguage(true)} />;
	if (!ready) return null;
	return <StudioTour onClose={() => setTutorial(false)} />;
}
