// Shared task metadata and immutable object selection for create/edit forms.
(function () {
  function escape(value) {
    return String(value ?? '').replace(/[&<>"']/g, (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[char]));
  }

  function editingTask() {
    if (location.hash.replace(/^#/, '') !== 'task-edit') return null;
    const selected = selectedTaskRecord();
    return selected ? taskRecords.find((task) => task.id === selected.id) || null : null;
  }

  function values(object, type) {
    const task = editingTask();
    return {
      name: window.EvalState.taskFormName ?? task?.name ?? `${object.name}_${type === 'health' ? '健康度评测' : '专项评测'}`,
      description: window.EvalState.taskFormDescription ?? task?.description ?? '',
      changeSummary: window.EvalState.taskFormChangeSummary ?? ''
    };
  }

  function update(field, value) {
    if (field === 'name') window.EvalState.taskFormName = value;
    if (field === 'description') window.EvalState.taskFormDescription = value;
    if (field === 'changeSummary') window.EvalState.taskFormChangeSummary = value;
  }

  function basicInfo(object, type) {
    const form = values(object, type);
    const changeSummary = editingTask() ? `<div class="keen-form-row metric-form-wide align-start task-description-row task-change-summary-row"><label for="task-form-change-summary"><i>*</i>变更说明</label><div><textarea id="task-form-change-summary" class="form-control metric-textarea task-description-textarea" required aria-required="true" placeholder="请说明本次修改的内容" oninput="window.EvalTaskForm.update('changeSummary', this.value)">${escape(form.changeSummary)}</textarea></div></div>` : '';
    return `<section class="eval-section task-basic-form"><div class="section-head"><span>任务基础信息</span></div><div class="keen-form-grid"><div class="keen-form-row"><label for="task-form-name"><i>*</i>任务名称</label><div><input id="task-form-name" class="form-control" value="${escape(form.name)}" placeholder="请输入任务名称" oninput="window.EvalTaskForm.update('name', this.value)" /></div></div><div class="keen-form-row metric-form-wide align-start task-description-row"><label for="task-form-description">任务描述</label><div><textarea id="task-form-description" class="form-control metric-textarea task-description-textarea" placeholder="请输入任务描述" oninput="window.EvalTaskForm.update('description', this.value)">${escape(form.description)}</textarea></div></div>${changeSummary}</div></section>`;
  }

  function objectSection(object, type) {
    const task = editingTask();
    const config = task ? task.currentConfig || taskConfigSnapshot(task) : null;
    return `<section class="eval-section health-object-section"><div class="section-head"><span>选择评测对象</span></div><div class="health-object-type-row"><label><i>*</i>对象类型</label><div class="inline-choice-group health-object-type-options" role="radiogroup" aria-label="对象类型"><label class="inline-choice selected"><input class="health-object-type" type="radio" name="${type}-object-type" value="Agent" checked ${task ? 'disabled' : ''} />Agent</label></div></div>${healthObjectPicker({ disableBound: type === 'health', allowCurrent: Boolean(task), locked: Boolean(task), selectedObject: config?.object || null })}</section>`;
  }

  function sampleConfig(object, type) {
    const source = type === 'health' ? 'Trace' : selectedTaskDataSource();
    const dataset = source === '数据集' ? selectedTaskDataset() : null;
    const previous = editingTask()?.currentConfig?.data || {};
    const range = !editingTask() ? traceDateSelection(object) : previous;
    return {
      source,
      datasetId: dataset?.id || null,
      datasetName: dataset?.name || null,
      traceSourceId: source === 'Trace' ? window.EvalState.taskTraceSourceId || (editingTask() ? previous.traceSourceId || null : selectedTaskTraceSource(object)?.id || null) : null,
      traceStart: source === 'Trace' && type !== 'health' ? window.EvalState.taskTraceStartDate || range.start || range.traceStart || null : null,
      traceEnd: source === 'Trace' && type !== 'health' ? window.EvalState.taskTraceEndDate || range.end || range.traceEnd || null : null
    };
  }

  window.EvalTaskForm = { editingTask, values, update, basicInfo, objectSection, sampleConfig };
})();
