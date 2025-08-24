import { ItemView, WorkspaceLeaf, TFile, Menu, TAbstractFile, Notice } from "obsidian";
import { ParaPluginSettings } from "./settings";

export const PARA_VIEW_TYPE = "para-view";

interface ParaTree {
  [key: string]: ParaTree;
}

export class ParaView extends ItemView {
  private settings: ParaPluginSettings;

  constructor(leaf: WorkspaceLeaf, settings: ParaPluginSettings) {
    super(leaf);
    this.settings = settings;
  }

  getViewType() {
    return PARA_VIEW_TYPE;
  }

  getDisplayText() {
    return "PARA";
  }

  async onOpen() {
    this.registerEvent(
      this.app.metadataCache.on("changed", () => {
        this.onOpen();
      })
    );

    const container = this.containerEl.children[1];
    container.empty();
    const header = container.createEl("h2", { text: "PARA View" });

    header.addEventListener("contextmenu", (event) => {
      const menu = new Menu();
      menu.addItem((item) =>
        item
          .setTitle("New folder")
          .setIcon("folder-plus")
          .onClick(async () => {
            const folderName = await this.promptForNewName("");
            if (folderName) {
              const newTag = `${this.settings.paraTags[0]}/${folderName}`;
              await this.app.vault.create(`${newTag}.md`, `---tags: [${newTag}]---`);
              this.onOpen();
            }
          })
      );
      menu.showAtMouseEvent(event);
    });

    const allTags = this.app.metadataCache.getTags();
    const paraTags = Object.keys(allTags).filter(tag => {
      return this.settings.paraTags.some(paraTag => tag.startsWith(`#${paraTag}`))
    });

    const tree = this.buildTree(paraTags);
    this.renderTree(tree, container.createEl("ul"));
    this.containerEl.addClass("para-view");
  }

  buildTree(tags: string[]): ParaTree {
    const tree: ParaTree = {};

    for (const tag of tags) {
      const parts = tag.substring(1).split('/');
      let node = tree;
      for (const part of parts) {
        if (!node[part]) {
          node[part] = {};
        }
        node = node[part];
      }
    }

    return tree;
  }

  renderTree(tree: ParaTree, container: HTMLElement, path: string = '') {
    for (const key in tree) {
      const newPath = path ? `${path}/${key}` : key;
      const li = container.createEl("li");
      li.setText(key);
      li.setAttr("draggable", true);

      li.addEventListener("dragstart", (event) => {
        event.dataTransfer.setData("text/plain", newPath);
      });

      li.addEventListener("dragover", (event) => {
        event.preventDefault();
      });

      li.addEventListener("drop", async (event) => {
        event.preventDefault();
        const oldPath = event.dataTransfer.getData("text/plain");
        const newParentPath = newPath;
        const oldName = oldPath.split('/').pop();
        const newPath = `${newParentPath}/${oldName}`;
        await this.renameTag(oldPath, newPath);
        this.onOpen();
      });

      li.addEventListener("contextmenu", (event) => {
        const menu = new Menu();
        menu.addItem((item) =>
          item
            .setTitle("Rename")
            .setIcon("pencil")
            .onClick(async () => {
              const newName = await this.promptForNewName(key);
              if (newName) {
                const oldPath = newPath;
                const newPath = path ? `${path}/${newName}` : newName;
                await this.renameTag(oldPath, newPath);
                this.onOpen();
              }
            })
        );
        menu.addItem((item) =>
          item
            .setTitle("New note")
            .setIcon("file-plus")
            .onClick(async () => {
              const noteName = await this.promptForNewName("");
              if (noteName) {
                const newTag = `${newPath}/${noteName}`;
                await this.app.vault.create(`${newTag}.md`, `---tags: [${newTag}]---`);
                this.onOpen();
              }
            })
        );
        menu.addItem((item) =>
          item
            .setTitle("Delete")
            .setIcon("trash")
            .onClick(async () => {
              if (await this.confirm("Are you sure you want to delete this?")) {
                await this.deleteTag(newPath);
                this.onOpen();
              }
            })
        );
        menu.showAtMouseEvent(event);
      });

      const children = tree[key];
      if (Object.keys(children).length > 0) {
        const ul = li.createEl("ul");
        li.addEventListener("click", (event) => {
          event.stopPropagation();
          ul.toggleClass("collapsed");
        });
        this.renderTree(children, ul, newPath);
      } else {
        li.addEventListener("click", async (event) => {
          event.stopPropagation();
          const files = this.getFilesWithTag(newPath);
          if (files.length > 0) {
            await this.app.workspace.getLeaf().openFile(files[0]);
          }
        });
      }
    }
  }

  async promptForNewName(oldName: string): Promise<string | null> {
    return new Promise((resolve) => {
      const prompt = new (this.app as any).obsidian.Modal(this.app);
      prompt.contentEl.createEl("h2", { text: "Rename" });
      const input = prompt.contentEl.createEl("input", { type: "text", value: oldName });
      const button = prompt.contentEl.createEl("button", { text: "Rename" });
      button.onClick = () => {
        prompt.close();
        resolve(input.value);
      };
      prompt.onClose = () => resolve(null);
      prompt.open();
    });
  }

  async confirm(message: string): Promise<boolean> {
    return new Promise((resolve) => {
      const prompt = new (this.app as any).obsidian.Modal(this.app);
      prompt.contentEl.createEl("h2", { text: message });
      const yesButton = prompt.contentEl.createEl("button", { text: "Yes" });
      yesButton.onClick = () => {
        prompt.close();
        resolve(true);
      };
      const noButton = prompt.contentEl.createEl("button", { text: "No" });
      noButton.onClick = () => {
        prompt.close();
        resolve(false);
      };
      prompt.onClose = () => resolve(false);
      prompt.open();
    });
  }

  getFilesWithTag(tag: string): TFile[] {
    return this.app.vault.getMarkdownFiles().filter(file => {
      const fileCache = this.app.metadataCache.getFileCache(file);
      const tags = fileCache.tags?.map(t => t.tag) || [];
      return tags.some(t => t === `#${tag}` || t.startsWith(`#${tag}/`));
    });
  }

  async renameTag(oldTag: string, newTag: string) {
    const files = this.getFilesWithTag(oldTag);
    for (const file of files) {
      await this.app.vault.process(file, (data) => {
        return data.replace(oldTag, newTag);
      });
    }
  }

  async deleteTag(tag: string) {
    const files = this.getFilesWithTag(tag);
    for (const file of files) {
      await this.app.vault.process(file, (data) => {
        return data.replace(new RegExp(`- ${tag}(/.*)?`, 'g'), "");
      });
    }
    new Notice(`Deleted tag ${tag}`);
  }

  async onClose() {
    // Nothing to clean up.
  }
}