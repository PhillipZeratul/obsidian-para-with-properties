import { App, Plugin, PluginSettingTab, Setting } from 'obsidian';
import { ParaView, PARA_VIEW_TYPE } from "./para-view";
import { ParaPluginSettings, DEFAULT_SETTINGS } from "./settings";

export default class ParaPlugin extends Plugin {
	settings: ParaPluginSettings;

	async onload() {
		await this.loadSettings();

		this.registerView(
			PARA_VIEW_TYPE,
			(leaf) => new ParaView(leaf, this.settings)
		);

		this.addRibbonIcon("folder-tree", "Open PARA view", () => {
			this.activateView();
		});

		this.addSettingTab(new ParaSettingTab(this.app, this));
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

class ParaSettingTab extends PluginSettingTab {
	plugin: ParaPlugin;

	constructor(app: App, plugin: ParaPlugin) {
		super(app, plugin);
		this.plugin = plugin;
	}

	display(): void {
		const {containerEl} = this;

		containerEl.empty();

		new Setting(containerEl)
			.setName('PARA Tags')
			.setDesc('A comma-separated list of tags to use for the PARA system.')
			.addText(text => text
				.setPlaceholder('Project,Area,Resource,Archive')
				.setValue(this.plugin.settings.paraTags.join(','))
				.onChange(async (value) => {
					this.plugin.settings.paraTags = value.split(',').map(t => t.trim());
					await this.plugin.saveSettings();
				}));
	}
}