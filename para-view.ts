import { ItemView, WorkspaceLeaf, TFile, Menu, TAbstractFile, Notice } from "obsidian";

export const PARA_VIEW_TYPE = "para-view";

interface ParaTree {
  [key: string]: ParaTree;
}

export class ParaView extends ItemView {

  constructor(leaf: WorkspaceLeaf) {
    super(leaf);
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
              const newPara = `Project/${folderName}`;
              await this.app.vault.create(`${newPara}.md`, `---PARA: ${newPara}---`);
              this.onOpen();
            }
          })
      );
      menu.showAtMouseEvent(event);
    });

    const allFiles = this.app.vault.getMarkdownFiles();
    const paraFiles = allFiles.filter(file => {
      const fileCache = this.app.metadataCache.getFileCache(file);
      return fileCache?.frontmatter?.PARA;
    });

    const paraTags = paraFiles.map(file => {
      const fileCache = this.app.metadataCache.getFileCache(file);
      return fileCache?.frontmatter?.PARA;
    }).filter(Boolean);

    const uniqueParaTags = [...new Set(paraTags)];

    const tree = this.buildTree(uniqueParaTags);
    this.renderTree(tree, container.createEl("ul"));
    this.containerEl.addClass("para-view");
  }

  buildTree(tags: string[]): ParaTree {
    const tree: ParaTree = {};

    for (const tag of tags) {
      const parts = tag.split('/');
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
        if (event.dataTransfer) {
          event.dataTransfer.setData("text/plain", newPath);
        }
      });

      li.addEventListener("dragover", (event) => {
        event.preventDefault();
      });

      li.addEventListener("drop", async (event) => {
        event.preventDefault();
        if (event.dataTransfer) {
          const oldPath = event.dataTransfer.getData("text/plain");
          const newParentPath: string = newPath;
          const oldName = oldPath.split('/').pop();
          const newFullPath = `${newPath}/${oldName}`;
          await this.renamePara(oldPath, newFullPath);
          this.onOpen();
        }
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
                const newFullPath = path ? `${path}/${newName}` : newName;
                await this.renamePara(oldPath, newFullPath);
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
                const newPara = `${newPath}/${noteName}`;
                await this.app.vault.create(`${newPara}.md`, `---PARA: ${newPara}---`);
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
                const files = this.getFilesWithPara(newPath);
                for (const file of files) {
                  await this.app.vault.process(file, (data) => {
                    const frontmatterRegex = /---\n(.*?)\n---/s;
                    const match = data.match(frontmatterRegex);
                    if (match) {
                      const frontmatter = match[1];
                      const newFrontmatter = frontmatter.replace(`PARA: ${newPath}`, ``);
                      return data.replace(frontmatter, newFrontmatter);
                    }
                    return data;
                  });
                }
                new Notice(`Deleted para ${newPath}`);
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
          ul.toggleClass("collapsed", !ul.hasClass("collapsed"));
        });
        this.renderTree(children, ul, newPath);
      } else {
        li.addEventListener("click", async (event) => {
          event.stopPropagation();
          const files = this.getFilesWithPara(newPath);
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

  getFilesWithPara(para: string): TFile[] {
    return this.app.vault.getMarkdownFiles().filter(file => {
      const fileCache = this.app.metadataCache.getFileCache(file);
      return fileCache?.frontmatter?.PARA === para;
    });
  }

  async renamePara(oldPara: string, newPara: string) {
    const files = this.getFilesWithPara(oldPara);
    for (const file of files) {
      await this.app.vault.process(file, (data) => {
        const frontmatterRegex = /---\n(.*?)\n---/s;
        const match = data.match(frontmatterRegex);
        if (match) {
          const frontmatter = match[1];
          const newFrontmatter = frontmatter.replace(`PARA: ${oldPara}`, `PARA: ${newPara}`);
          return data.replace(frontmatter, newFrontmatter);
        }
        return data;
      });
    }
  }

  

  async onClose() {
    // Nothing to clean up.
  }
}