import { useEffect } from "react";

/**
 * Finder's "Open With" hands the path to the main process, which forwards it
 * here. Only a mounted workspace can host a file pane, so the listener lives
 * with the workspace rather than at the router root.
 */
export function useOpenFileFromSystem(
	openFile: (filePath: string) => void,
): void {
	useEffect(() => {
		const ipcRenderer = window.ipcRenderer;
		if (!ipcRenderer) return;
		const handler = (filePath: string) => openFile(filePath);
		ipcRenderer.on("open-file-path", handler);
		return () => ipcRenderer.off("open-file-path", handler);
	}, [openFile]);
}
