import { App, Modal, Notice, Setting } from "obsidian";
import {
  CONDITION_METRICS,
  OPERATOR_OPTIONS,
  TIMEFRAME_OPTIONS
} from "../constants";
import { nowIso, splitList, today, uid } from "../lib/utils";
import { validateTradePlan } from "../lib/trade-plan-validation";
import type { ConditionGroup, StructuredCondition, TradePlanFormData } from "../types";
import type { VaultRepository } from "../vault-repository";
import { NoteSuggest } from "./note-suggest";

const STEP_LABELS = ["基本信息", "触发与入场", "风险与退出", "来源与证据", "高级研究与评估"];

export class TradePlanWizardModal extends Modal {
  private step = 0;
  private data: TradePlanFormData;
  private generationMeta: Record<string, any> = {};
  private advanced: Record<string, any> = {
    execution_model: "staged_entry",
    risk_model: "combined",
    exit_model: "staged_targets",
    method_version: "trade-method-v1",
    signal_rule_set_version: "technical-signals-v1",
    expected_holding_period: "",
    expected_volatility: null,
    expected_mfe: null,
    expected_mae: null,
    benchmark: "",
    evaluation_policy: "",
    evaluation_horizons: ["1d", "5d", "20d", "60d"],
    next_completion_at: ""
  };

  constructor(
    app: App,
    private readonly repository: VaultRepository,
    private readonly defaults: { riskControlMode: string; riskBudgetPct: number | null; positionCapPct: number | null },
    initial: Record<string, any> = {}
  ) {
    super(app);
    this.data = {
      stock: initial.stock ?? "",
      review_date: initial.review_date ?? today(),
      plan_status: initial.plan_status ?? "draft",
      priority: initial.priority ?? 3,
      direction: initial.direction ?? "long",
      holding_style: initial.holding_style ?? "swing",
      strategy_family: initial.strategy_family ?? "trend_following",
      setup: initial.setup ?? "",
      primary_analysis: initial.primary_analysis ?? "",
      trigger_groups: initial.trigger_groups ?? [{ id: "A", logic: "all", conditions: [] }],
      entry_mode: initial.entry_mode ?? "market_after_trigger",
      entry_low: initial.entry_low,
      entry_high: initial.entry_high,
      entry_price: initial.entry_price,
      reference_level: initial.reference_level,
      stop_mode: initial.stop_conditions?.[0]?.mode ?? initial.stop_mode ?? "thesis_invalidation",
      stop_value: initial.stop_conditions?.[0]?.stop_price ?? initial.stop_value,
      stop_description: initial.stop_conditions?.[0]?.description ?? initial.stop_description ?? "来源观点失效时退出",
      cancellation_conditions: initial.cancellation_conditions ?? ["expired_without_trigger"],
      valid_from: initial.valid_from ?? nowIso(),
      validity_mode: initial.validity_mode ?? "trading_days",
      validity_trading_days: initial.validity_trading_days ?? 5,
      valid_until: initial.valid_until,
      risk_control_mode: initial.risk_control_mode ?? defaults.riskControlMode,
      risk_budget_pct: initial.risk_budget_pct ?? defaults.riskBudgetPct ?? undefined,
      risk_budget_amount: initial.risk_budget_amount,
      position_cap_pct: initial.position_cap_pct ?? defaults.positionCapPct ?? undefined,
      target_1: initial.target_1,
      target_2: initial.target_2,
      primary_hypothesis: initial.primary_hypothesis ?? "",
      invalidation_condition: initial.invalidation_condition ?? "",
      expected_catalysts: initial.expected_catalysts ?? [],
      deferred_fields: initial.deferred_fields ?? ["expected_volatility", "expected_mfe", "expected_mae", "benchmark", "evaluation_policy"],
      waived_fields: initial.waived_fields ?? [],
      not_applicable_fields: initial.not_applicable_fields ?? []
    };
    Object.assign(this.advanced, initial);
    this.generationMeta = {
      ai_generated: Boolean(initial.ai_generated),
      model: initial.model ?? "manual",
      prompt_version: initial.prompt_version ?? "manual-form-v1",
      input_hash: initial.input_hash ?? null,
      generated_at: initial.generated_at ?? nowIso()
    };
  }

  onOpen(): void {
    this.modalEl.addClass("ob-stock-review-modal", "ob-trade-plan-wizard");
    this.render();
  }

  private render(): void {
    this.contentEl.empty();
    this.titleEl.setText(`交易计划：${this.step + 1}. ${STEP_LABELS[this.step]}`);
    const progress = this.contentEl.createDiv({ cls: "ob-wizard-progress" });
    STEP_LABELS.forEach((label, index) => {
      const item = progress.createDiv({ cls: `ob-wizard-step ${index === this.step ? "is-active" : ""} ${index < this.step ? "is-complete" : ""}` });
      item.setText(`${index + 1} ${label}`);
      item.onclick = () => { this.step = index; this.render(); };
    });
    const panel = this.contentEl.createDiv({ cls: "ob-wizard-panel" });
    if (this.step === 0) this.renderBasic(panel);
    if (this.step === 1) this.renderTriggerEntry(panel);
    if (this.step === 2) this.renderRiskExit(panel);
    if (this.step === 3) this.renderSources(panel);
    if (this.step === 4) this.renderAdvanced(panel);
    this.renderFooter();
  }

  private renderBasic(container: HTMLElement): void {
    new Setting(container).setName("股票").addText((text) => {
      text.setValue(this.data.stock).onChange((value) => this.data.stock = value);
      new NoteSuggest(this.app, text.inputEl, this.repository.getRootFolder(), (file) => this.app.metadataCache.getFileCache(file)?.frontmatter?.type === "entity.stock");
    });
    new Setting(container).setName("复盘日期").addText((text) => text.setValue(this.data.review_date).onChange((value) => this.data.review_date = value));
    new Setting(container).setName("计划状态").addDropdown((dropdown) => dropdown
      .addOptions({ idea: "交易想法", draft: "草稿", incomplete: "待补全", planned: "已形成计划", executable: "可执行" })
      .setValue(this.data.plan_status)
      .onChange((value) => this.data.plan_status = value));
    new Setting(container).setName("优先级").addSlider((slider) => slider.setLimits(1, 5, 1).setValue(this.data.priority).setDynamicTooltip().onChange((value) => this.data.priority = value));
    new Setting(container).setName("交易方向").addDropdown((dropdown) => dropdown
      .addOptions({ long: "做多", short: "做空" })
      .setValue(this.data.direction)
      .onChange((value) => this.data.direction = value as "long" | "short"));
    new Setting(container).setName("持有方式").addDropdown((dropdown) => dropdown
      .addOptions({ intraday: "日内", short_term: "短线", swing: "波段", medium_term: "中期", long_term: "长期" })
      .setValue(this.data.holding_style)
      .onChange((value) => {
        this.data.holding_style = value;
        const defaults: Record<string, number | undefined> = { intraday: 1, short_term: 3, swing: 5, medium_term: 20, long_term: undefined };
        this.data.validity_trading_days = defaults[value];
      }));
    new Setting(container).setName("策略家族").addDropdown((dropdown) => dropdown
      .addOptions({
        trend_following: "趋势跟随",
        mean_reversion: "均值回归",
        breakout: "突破",
        event_driven: "事件驱动",
        sector_rotation: "板块轮动",
        relative_strength: "相对强弱",
        fundamental_repricing: "基本面重估",
        custom: "自定义"
      })
      .setValue(this.data.strategy_family)
      .onChange((value) => this.data.strategy_family = value));
    new Setting(container).setName("Setup / 机会结构").addText((text) => text.setValue(this.data.setup).onChange((value) => this.data.setup = value));
    new Setting(container).setName("主来源分析").setDesc("必须选择我的正式 analysis.record").addText((text) => {
      text.setValue(this.data.primary_analysis).onChange((value) => this.data.primary_analysis = value);
      new NoteSuggest(this.app, text.inputEl, this.repository.getRootFolder(), (file) => {
        const fm = this.app.metadataCache.getFileCache(file)?.frontmatter;
        return fm?.type === "analysis.record" && fm?.author_role === "self";
      });
    });
  }

  private renderTriggerEntry(container: HTMLElement): void {
    container.createEl("h3", { text: "触发条件构建器" });
    const group = this.data.trigger_groups[0] ?? { id: "A", logic: "all", conditions: [] };
    this.data.trigger_groups = [group];
    new Setting(container).setName("组内逻辑").addDropdown((dropdown) => dropdown
      .addOptions({ all: "全部满足（AND）", any: "任意满足（OR）" })
      .setValue(group.logic)
      .onChange((value) => { group.logic = value as "all" | "any"; }));
    const rows = container.createDiv({ cls: "ob-condition-list" });
    group.conditions.forEach((condition, index) => this.renderConditionRow(rows, condition, index));
    const add = container.createEl("button", { text: "+ 添加条件" });
    add.onclick = () => {
      group.conditions.push({
        id: uid("cond"), group_id: "A", logic_with_previous: "and", timeframe: "one_day",
        category: "technical", metric: "multi_timeframe_resonance", operator: "equals", value: "bullish", required: true
      });
      this.render();
    };

    container.createEl("h3", { text: "入场方式" });
    new Setting(container).setName("入场模式").addDropdown((dropdown) => dropdown
      .addOptions({ price_range: "价格区间", single_price: "单一价格", market_after_trigger: "条件触发后市价", relative_to_level: "相对关键位置", pullback_zone: "回踩区间" })
      .setValue(this.data.entry_mode)
      .onChange((value) => { this.data.entry_mode = value; this.render(); }));
    if (["price_range", "pullback_zone"].includes(this.data.entry_mode)) {
      this.numberSetting(container, "入场下限", this.data.entry_low, (value) => this.data.entry_low = value);
      this.numberSetting(container, "入场上限", this.data.entry_high, (value) => this.data.entry_high = value);
    } else if (this.data.entry_mode === "single_price") {
      this.numberSetting(container, "入场价格", this.data.entry_price, (value) => this.data.entry_price = value);
    } else if (this.data.entry_mode === "relative_to_level") {
      this.numberSetting(container, "参考关键位置", this.data.reference_level, (value) => this.data.reference_level = value);
    }
  }

  private renderConditionRow(container: HTMLElement, condition: StructuredCondition, index: number): void {
    const row = container.createDiv({ cls: "ob-condition-row" });
    const timeframe = row.createEl("select");
    for (const option of TIMEFRAME_OPTIONS) {
      const element = timeframe.createEl("option", { text: option.label });
      element.value = option.value;
    }
    timeframe.value = condition.timeframe;
    timeframe.onchange = () => condition.timeframe = timeframe.value as StructuredCondition["timeframe"];
    const metric = row.createEl("select");
    for (const option of CONDITION_METRICS) {
      const element = metric.createEl("option", { text: option.label });
      element.value = option.value;
    }
    metric.value = condition.metric;
    metric.onchange = () => condition.metric = metric.value;
    const operator = row.createEl("select");
    for (const option of OPERATOR_OPTIONS) {
      const element = operator.createEl("option", { text: option.label });
      element.value = option.value;
    }
    operator.value = condition.operator;
    operator.onchange = () => condition.operator = operator.value;
    const value = row.createEl("input");
    value.type = "text";
    value.value = String(condition.value ?? "");
    value.placeholder = "目标值";
    value.oninput = () => condition.value = value.value;
    const remove = row.createEl("button", { text: "删除", cls: "mod-warning" });
    remove.onclick = () => {
      this.data.trigger_groups[0]?.conditions.splice(index, 1);
      this.render();
    };
  }

  private renderRiskExit(container: HTMLElement): void {
    new Setting(container).setName("止损或风险退出模式").addDropdown((dropdown) => dropdown
      .addOptions({ fixed_price: "固定价格止损", fixed_percentage: "固定比例止损", atr: "ATR 止损", technical_invalidation: "技术结构失效", thesis_invalidation: "观点失效", time_stop: "时间止损", combined: "组合风险模型", custom: "自定义" })
      .setValue(this.data.stop_mode)
      .onChange((value) => { this.data.stop_mode = value; this.render(); }));
    if (["fixed_price", "fixed_percentage", "atr", "time_stop"].includes(this.data.stop_mode)) {
      this.numberSetting(container, "止损参数", this.data.stop_value, (value) => this.data.stop_value = value);
    }
    new Setting(container).setName("风险退出说明").addTextArea((area) => {
      area.inputEl.rows = 3;
      area.setValue(this.data.stop_description).onChange((value) => this.data.stop_description = value);
    });

    container.createEl("h3", { text: "取消条件" });
    const cancellationOptions: Record<string, string> = {
      expired_without_trigger: "到期仍未触发",
      source_thesis_invalidated: "来源观点失效",
      market_turns_bearish: "大盘转为看空",
      sector_turns_bearish: "板块转为看空",
      opposite_multi_timeframe_resonance: "出现反向多周期共振",
      risk_reward_below_minimum: "风险收益比低于最低要求",
      price_gaps_beyond_reasonable_entry: "价格越过合理入场区",
      expected_catalyst_invalidated: "预期催化剂被证伪"
    };
    for (const [value, label] of Object.entries(cancellationOptions)) {
      new Setting(container).setName(label).addToggle((toggle) => toggle
        .setValue(this.data.cancellation_conditions.includes(value))
        .onChange((checked) => {
          this.data.cancellation_conditions = checked
            ? Array.from(new Set([...this.data.cancellation_conditions, value]))
            : this.data.cancellation_conditions.filter((item) => item !== value);
        }));
    }
    this.numberSetting(container, "第一目标价", this.data.target_1, (value) => this.data.target_1 = value);
    this.numberSetting(container, "第二目标价（可放弃）", this.data.target_2, (value) => this.data.target_2 = value);

    container.createEl("h3", { text: "有效期" });
    new Setting(container).setName("有效期模式").addDropdown((dropdown) => dropdown
      .addOptions({ trading_days: "N 个交易日", fixed_date: "指定截止日期", until_event: "直到指定事件", manual: "手工结束" })
      .setValue(this.data.validity_mode)
      .onChange((value) => { this.data.validity_mode = value; this.render(); }));
    new Setting(container).setName("开始时间").addText((text) => text.setValue(this.data.valid_from).onChange((value) => this.data.valid_from = value));
    if (this.data.validity_mode === "trading_days") {
      this.numberSetting(container, "有效交易日数", this.data.validity_trading_days, (value) => this.data.validity_trading_days = value, true);
    } else if (this.data.validity_mode === "fixed_date") {
      new Setting(container).setName("截止日期").addText((text) => text.setValue(this.data.valid_until ?? "").onChange((value) => this.data.valid_until = value));
    }

    container.createEl("h3", { text: "风险额度与仓位" });
    new Setting(container).setName("风险控制模式").addDropdown((dropdown) => dropdown
      .addOptions({ account_risk_pct: "账户风险比例", fixed_amount: "固定风险金额", position_cap_pct: "最大仓位比例", risk_pct_and_position_cap: "风险比例 + 仓位上限" })
      .setValue(this.data.risk_control_mode)
      .onChange((value) => this.data.risk_control_mode = value));
    this.numberSetting(container, "账户风险比例（%）", this.data.risk_budget_pct, (value) => this.data.risk_budget_pct = value);
    this.numberSetting(container, "固定风险金额", this.data.risk_budget_amount, (value) => this.data.risk_budget_amount = value);
    this.numberSetting(container, "最大仓位比例（%）", this.data.position_cap_pct, (value) => this.data.position_cap_pct = value);
  }

  private renderSources(container: HTMLElement): void {
    new Setting(container).setName("核心交易假设").addTextArea((area) => {
      area.inputEl.rows = 6;
      area.setValue(this.data.primary_hypothesis).onChange((value) => this.data.primary_hypothesis = value);
    });
    new Setting(container).setName("观点/交易失效条件").addTextArea((area) => {
      area.inputEl.rows = 4;
      area.setValue(this.data.invalidation_condition).onChange((value) => this.data.invalidation_condition = value);
    });
    new Setting(container).setName("预期催化剂").setDesc("逗号或换行分隔").addTextArea((area) => {
      area.inputEl.rows = 4;
      area.setValue(this.data.expected_catalysts.join("\n")).onChange((value) => this.data.expected_catalysts = splitList(value));
    });
    const primary = this.repository.findByLink(this.data.primary_analysis);
    if (primary) {
      const fm = this.repository.getRecord(primary).frontmatter;
      container.createDiv({ cls: "ob-context-card", text: `主分析：${fm.headline ?? primary.basename}｜${fm.stance ?? ""}｜${fm.horizon_bucket ?? ""}` });
    }
    container.createEl("p", { cls: "setting-item-description", text: "市场分析、板块分析、逐分析师对照和 signal snapshot 可由 AI 生成命令自动补入；V1 表单优先保证主分析与核心假设可回溯。" });
  }

  private renderAdvanced(container: HTMLElement): void {
    new Setting(container).setName("执行模型").addDropdown((dropdown) => dropdown
      .addOptions({ single_entry: "一次入场", staged_entry: "分批入场", limit_order: "限价", market_after_trigger: "触发后市价", vwap: "VWAP", custom: "自定义" })
      .setValue(this.advanced.execution_model)
      .onChange((value) => this.advanced.execution_model = value));
    new Setting(container).setName("退出模型").addDropdown((dropdown) => dropdown
      .addOptions({ fixed_target: "固定目标价", staged_targets: "分批目标", trailing_stop: "移动止损", technical_exit: "技术条件退出", time_exit: "时间退出", thesis_exit: "观点失效退出", custom: "自定义" })
      .setValue(this.advanced.exit_model)
      .onChange((value) => this.advanced.exit_model = value));
    new Setting(container).setName("Benchmark").addText((text) => text.setValue(this.advanced.benchmark ?? "").onChange((value) => this.advanced.benchmark = value));
    new Setting(container).setName("Evaluation Policy").addText((text) => text.setValue(this.advanced.evaluation_policy ?? "").onChange((value) => this.advanced.evaluation_policy = value));
    this.numberSetting(container, "Expected MFE", this.advanced.expected_mfe, (value) => this.advanced.expected_mfe = value);
    this.numberSetting(container, "Expected MAE", this.advanced.expected_mae, (value) => this.advanced.expected_mae = value);
    const disposable = ["expected_volatility", "expected_mfe", "expected_mae", "benchmark", "evaluation_policy", "target_2"];
    container.createEl("h3", { text: "高级字段处置" });
    for (const field of disposable) {
      const row = new Setting(container).setName(field);
      row.addDropdown((dropdown) => {
        const current = this.data.deferred_fields.includes(field) ? "deferred" : this.data.waived_fields.includes(field) ? "waived" : this.data.not_applicable_fields.includes(field) ? "not_applicable" : "fill";
        dropdown.addOptions({ fill: "填写/已填写", deferred: "稍后补充", waived: "主动不填", not_applicable: "不适用" }).setValue(current).onChange((value) => {
          this.data.deferred_fields = this.data.deferred_fields.filter((item) => item !== field);
          this.data.waived_fields = this.data.waived_fields.filter((item) => item !== field);
          this.data.not_applicable_fields = this.data.not_applicable_fields.filter((item) => item !== field);
          if (value === "deferred") this.data.deferred_fields.push(field);
          if (value === "waived") this.data.waived_fields.push(field);
          if (value === "not_applicable") this.data.not_applicable_fields.push(field);
        });
      });
    }
    const validation = validateTradePlan(this.data);
    const status = container.createDiv({ cls: `ob-validation ${validation.valid ? "is-valid" : "is-invalid"}` });
    status.createEl("strong", { text: validation.valid ? "最低可执行字段已完整" : "当前仍为待补全" });
    if (validation.missing.length) status.createEl("p", { text: `缺少：${validation.missing.join("、")}` });
    if (validation.warnings.length) status.createEl("p", { text: `提示：${validation.warnings.join("、")}` });
  }

  private numberSetting(container: HTMLElement, label: string, value: number | undefined | null, setter: (value: number | undefined) => void, integer = false): void {
    new Setting(container).setName(label).addText((text) => {
      text.inputEl.type = "number";
      if (integer) text.inputEl.step = "1";
      text.setValue(value == null ? "" : String(value)).onChange((next) => setter(next.trim() ? Number(next) : undefined));
    });
  }

  private renderFooter(): void {
    const footer = this.contentEl.createDiv({ cls: "ob-modal-footer ob-wizard-footer" });
    const previous = footer.createEl("button", { text: "上一步" });
    previous.disabled = this.step === 0;
    previous.onclick = () => { if (this.step > 0) { this.step -= 1; this.render(); } };
    footer.createEl("button", { text: "保存草稿" }).onclick = () => void this.save(false);
    if (this.step < STEP_LABELS.length - 1) {
      footer.createEl("button", { text: "下一步", cls: "mod-cta" }).onclick = () => { this.step += 1; this.render(); };
    } else {
      footer.createEl("button", { text: "校验并保存", cls: "mod-cta" }).onclick = () => void this.save(true);
    }
  }

  private async save(validate = false): Promise<void> {
    const result = validateTradePlan(this.data);
    if (validate && !result.valid) {
      new Notice(`仍缺少：${result.missing.join("、")}`);
      return;
    }
    const stop: Record<string, unknown> = { mode: this.data.stop_mode, description: this.data.stop_description };
    if (this.data.stop_mode === "fixed_price") stop.stop_price = this.data.stop_value;
    if (this.data.stop_mode === "fixed_percentage") stop.stop_pct = this.data.stop_value;
    if (this.data.stop_mode === "atr") stop.atr_multiple = this.data.stop_value;
    if (this.data.stop_mode === "time_stop") stop.trading_days = this.data.stop_value;
    const record = {
      schema_version: 1,
      type: "trade.plan.snapshot",
      uid: uid("plan"),
      trade_case: null,
      stock: this.data.stock,
      review_date: this.data.review_date,
      as_of: nowIso(),
      plan_status: result.valid ? "planned" : "incomplete",
      priority: this.data.priority,
      direction: this.data.direction,
      holding_style: this.data.holding_style,
      strategy_family: this.data.strategy_family,
      setup: this.data.setup,
      trigger_method: "structured_condition_builder",
      trigger_groups: this.data.trigger_groups,
      entry_mode: this.data.entry_mode,
      entry_low: this.data.entry_low,
      entry_high: this.data.entry_high,
      entry_price: this.data.entry_price,
      reference_level: this.data.reference_level,
      stop_conditions: [stop],
      cancellation_conditions: this.data.cancellation_conditions,
      target_1: this.data.target_1,
      target_2: this.data.target_2,
      valid_from: this.data.valid_from,
      validity_mode: this.data.validity_mode,
      validity_trading_days: this.data.validity_trading_days,
      valid_until: this.data.valid_until,
      risk_control_mode: this.data.risk_control_mode,
      risk_budget_pct: this.data.risk_budget_pct,
      risk_budget_amount: this.data.risk_budget_amount,
      position_cap_pct: this.data.position_cap_pct,
      primary_analysis: this.data.primary_analysis,
      supporting_analyses: [], market_analyses: [], sector_analyses: [], comparison_refs: [], signal_snapshots: [],
      primary_hypothesis: this.data.primary_hypothesis,
      supporting_evidence: [],
      invalidation_condition: this.data.invalidation_condition,
      expected_catalysts: this.data.expected_catalysts,
      execution_model: this.advanced.execution_model,
      risk_model: this.data.stop_mode,
      exit_model: this.advanced.exit_model,
      method_version: this.advanced.method_version,
      signal_rule_set_version: this.advanced.signal_rule_set_version,
      expected_holding_period: this.advanced.expected_holding_period || null,
      expected_volatility: this.advanced.expected_volatility,
      expected_mfe: this.advanced.expected_mfe,
      expected_mae: this.advanced.expected_mae,
      benchmark: this.advanced.benchmark || null,
      evaluation_policy: this.advanced.evaluation_policy || null,
      evaluation_horizons: this.advanced.evaluation_horizons,
      evaluation_status: "not_scheduled",
      next_evaluation_at: null,
      deferred_fields: this.data.deferred_fields,
      waived_fields: this.data.waived_fields,
      not_applicable_fields: this.data.not_applicable_fields,
      next_completion_at: this.advanced.next_completion_at || null,
      completion_status: result.valid ? "minimum_complete" : "incomplete",
      review_status: "unreviewed",
      reviewed_at: null,
      ai_generated: this.generationMeta.ai_generated,
      generated_at: this.generationMeta.generated_at,
      model: this.generationMeta.model,
      prompt_version: this.generationMeta.prompt_version,
      input_hash: this.generationMeta.input_hash
    };
    await this.repository.writeTradePlan(record);
    this.close();
  }
}
