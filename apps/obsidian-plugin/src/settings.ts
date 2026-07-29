import { App, Notice, PluginSettingTab, Setting } from "obsidian";
import type OBStockReviewPlugin from "./main";
import { MANAGED_ROOT_FOLDER } from "./constants";

export class OBStockReviewSettingTab extends PluginSettingTab {
  constructor(app: App, private readonly plugin: OBStockReviewPlugin) {
    super(app, plugin);
  }

  display(): void {
    const { containerEl } = this;
    containerEl.empty();
    containerEl.createEl("h2", { text: "OB Stock Review 设置" });

    new Setting(containerEl)
      .setName("固定数据根目录")
      .setDesc(`插件生成、查询和修改的全部业务文件都限制在 ${MANAGED_ROOT_FOLDER}/；不会扫描或修改 Vault 中的其他文件夹。`)
      .addText((text) => {
        text.setValue(MANAGED_ROOT_FOLDER);
        text.setDisabled(true);
      });

    new Setting(containerEl)
      .setName("外部服务地址")
      .setDesc("本地 FastAPI 服务，默认 http://127.0.0.1:8765")
      .addText((text) => text
        .setPlaceholder("http://127.0.0.1:8765")
        .setValue(this.plugin.settings.serviceUrl)
        .onChange(async (value) => {
          this.plugin.settings.serviceUrl = value.trim();
          await this.plugin.saveSettings();
        }));

    new Setting(containerEl)
      .setName("API Token")
      .setDesc("服务启用 OBSR_API_TOKEN 后填写；插件本地数据中会保存该值。")
      .addText((text) => {
        text.inputEl.type = "password";
        text.setValue(this.plugin.settings.apiToken).onChange(async (value) => {
          this.plugin.settings.apiToken = value;
          await this.plugin.saveSettings();
        });
      });

    new Setting(containerEl)
      .setName("测试服务连接")
      .addButton((button) => button.setButtonText("连接测试").onClick(async () => {
        button.setDisabled(true);
        try {
          const result = await this.plugin.service.health();
          button.setButtonText(`已连接：${result.ai_provider} / ${result.version}`);
        } catch (error) {
          button.setButtonText(`失败：${error instanceof Error ? error.message : String(error)}`);
        } finally {
          window.setTimeout(() => button.setDisabled(false), 800);
        }
      }));

    new Setting(containerEl)
      .setName("默认市场")
      .addText((text) => text.setValue(this.plugin.settings.defaultMarket).onChange(async (value) => {
        this.plugin.settings.defaultMarket = value.trim();
        await this.plugin.saveSettings();
      }));

    containerEl.createEl("h3", { text: "交易风险默认值" });
    new Setting(containerEl)
      .setName("默认风险控制模式")
      .addDropdown((dropdown) => dropdown
        .addOptions({
          account_risk_pct: "账户风险比例",
          fixed_amount: "固定风险金额",
          position_cap_pct: "最大仓位比例",
          risk_pct_and_position_cap: "风险比例 + 仓位上限"
        })
        .setValue(this.plugin.settings.defaultRiskControlMode)
        .onChange(async (value) => {
          this.plugin.settings.defaultRiskControlMode = value;
          await this.plugin.saveSettings();
        }));
    new Setting(containerEl)
      .setName("默认账户风险比例（%）")
      .addText((text) => text
        .setPlaceholder("例如 0.5")
        .setValue(this.plugin.settings.defaultRiskBudgetPct?.toString() ?? "")
        .onChange(async (value) => {
          this.plugin.settings.defaultRiskBudgetPct = value.trim() ? Number(value) : null;
          await this.plugin.saveSettings();
        }));
    new Setting(containerEl)
      .setName("默认最大仓位（%）")
      .addText((text) => text
        .setPlaceholder("例如 10")
        .setValue(this.plugin.settings.defaultPositionCapPct?.toString() ?? "")
        .onChange(async (value) => {
          this.plugin.settings.defaultPositionCapPct = value.trim() ? Number(value) : null;
          await this.plugin.saveSettings();
        }));

    containerEl.createEl("h3", { text: "行情 CSV" });
    new Setting(containerEl)
      .setName("CSV 路径模板")
      .setDesc("供信号计算表单预填；可使用 {symbol} 和 {timeframe}，例如 /data/{symbol}-{timeframe}.csv")
      .addText((text) => text
        .setPlaceholder("/data/{symbol}-{timeframe}.csv")
        .setValue(this.plugin.settings.marketCsvTemplate)
        .onChange(async (value) => {
          this.plugin.settings.marketCsvTemplate = value.trim();
          await this.plugin.saveSettings();
        }));

    containerEl.createEl("h3", { text: "文件夹" });
    for (const [key, value] of Object.entries(this.plugin.settings.folders)) {
      new Setting(containerEl)
        .setName(key)
        .setDesc(`相对于 ${MANAGED_ROOT_FOLDER}/ 的子目录；不允许使用绝对路径或 ..。`)
        .addText((text) => text.setValue(value).onChange(async (next) => {
          const normalized = next.trim().replaceAll("\\", "/").replace(/^\/+|\/+$/g, "");
          if (!normalized || normalized.split("/").includes("..")) {
            new Notice(`无效路径：必须位于 ${MANAGED_ROOT_FOLDER}/ 内`);
            text.setValue(value);
            return;
          }
          (this.plugin.settings.folders as unknown as Record<string, string>)[key] = normalized.startsWith(`${MANAGED_ROOT_FOLDER}/`)
            ? normalized.slice(MANAGED_ROOT_FOLDER.length + 1)
            : normalized;
          await this.plugin.saveSettings();
        }));
    }
  }
}
