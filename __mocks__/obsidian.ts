// Obsidian APIのモック（テスト環境用）
export class Plugin {
  app: unknown;
  manifest: unknown;
  loadData = jest.fn().mockResolvedValue({});
  saveData = jest.fn().mockResolvedValue(undefined);
  addRibbonIcon = jest.fn();
  addSettingTab = jest.fn();
}

export class PluginSettingTab {
  app: unknown;
  plugin: unknown;
  containerEl: {
    empty: () => void;
    createEl: () => HTMLElement;
  } = {
    empty: jest.fn(),
    createEl: jest.fn().mockReturnValue(document.createElement("div")),
  };
  constructor(app: unknown, plugin: unknown) {
    this.app = app;
    this.plugin = plugin;
  }
}

export class Notice {
  constructor(public message: string) {}
}

export class Setting {
  constructor(public containerEl: unknown) {}
  setName = jest.fn().mockReturnThis();
  setDesc = jest.fn().mockReturnThis();
  addText = jest.fn().mockReturnThis();
  addButton = jest.fn().mockReturnThis();
  setWarning = jest.fn().mockReturnThis();
}

export const requestUrl = jest.fn();
