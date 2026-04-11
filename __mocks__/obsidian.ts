export const Plugin = class {};
export const PluginSettingTab = class {};
export const Setting = class {
  setName() { return this; }
  setDesc() { return this; }
  addText() { return this; }
  addButton() { return this; }
};
export const Notice = class {
  constructor(_msg: string) {}
};
export const requestUrl = jest.fn();
