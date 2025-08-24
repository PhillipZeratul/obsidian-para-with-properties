import { App, Plugin, PluginSettingTab, Setting } from 'obsidian';
import { ParaView, PARA_VIEW_TYPE } from "./para-view";
import { ParaPluginSettings, DEFAULT_SETTINGS } from "./settings";

export default class ParaPlugin extends Plugin {
	settings: ParaPluginSettings;

	async onload() {
		await this.loadSettings();

		this.registerView(
			PARA_VIEW_TYPE,
			(leaf) => new ParaView(leaf)
		);

		this.addRibbonIcon("folder-tree", "Open PARA view", () => {
			this.activateView();
		});

		
	}

	async activateView() {
		this.app.workspace.detachLeavesOfType(PARA_VIEW_TYPE);

		await this.app.workspace.getLeftLeaf(false).setViewState({
			type: PARA_VIEW_TYPE,
			active: true,
		});

		this.app.workspace.revealLeaf(
			this.app.workspace.getLeavesOfType(PARA_VIEW_TYPE)[0]
		);
	}

	onunload() {

	}

	async loadSettings() {
		this.settings = Object.assign({}, DEFAULT_SETTINGS, await this.loadData());
	}

	async saveSettings() {
		await this.saveData(this.settings);
	}
}

