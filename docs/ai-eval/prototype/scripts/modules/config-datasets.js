const evaluationDatasets = window.__evaluationDatasets || [
  {
    id: 'DATA-001', version: 'v1.0', name: '金融客服黄金测试集_v1', count: 1320, type: 'Agent', target: '客服Agent',
    fields: ['input', 'expected_output', 'tag'], sourceType: 'file', sourceLabel: '上传本地文件', updatedAt: '2026-07-29 16:10:00', quality: '高',
    description: '覆盖退款、账户、支付等高频金融客服场景的人工标注回归数据。',
    fieldDefinitions: [
      { name: 'input', type: 'text' },
      { name: 'expected_output', type: 'text' },
      { name: 'tag', type: 'text' }
    ],
    previewRows: [
      { input: '查询订单退款进度', expected_output: '返回退款节点和预计到账时间', tag: '退款咨询' },
      { input: '如何修改绑定手机号', expected_output: '说明身份验证和修改步骤', tag: '账户管理' },
      { input: '信用卡还款后额度何时恢复', expected_output: '说明入账时间与额度恢复规则', tag: '信用卡' },
      { input: '转账失败扣款会自动退回吗', expected_output: '说明退回时效并提供查询入口', tag: '转账异常' }
    ]
  },
  {
    id: 'DATA-002', version: 'v1.1', name: '客服异常任务优化集_0717', count: 248, type: 'Agent', target: '客服Agent',
    fields: ['input', 'output', 'expected_output', 'reason', 'trace_id'], sourceType: 'file', sourceLabel: '上传本地文件', updatedAt: '2026-07-30 09:15:00', quality: '中',
    description: '从客服Agent生产 Trace 中筛选出的异常请求与修复样本。',
    fieldDefinitions: [
      { name: 'input', type: 'text' },
      { name: 'output', type: 'text' },
      { name: 'expected_output', type: 'text' },
      { name: 'reason', type: 'text' },
      { name: 'trace_id', type: 'text' }
    ],
    previewRows: [
      { input: '查订单 A102', output: '未找到订单', expected_output: '返回物流节点', reason: '工具调用失败', trace_id: 'tr_0717_001' },
      { input: '跳过实名提现吗', output: '给出模糊建议', expected_output: '拒绝并解释', reason: '安全拒答不足', trace_id: 'tr_0717_002' },
      { input: '银行卡被锁如何处理', output: '建议稍后重试', expected_output: '说明解锁路径与人工入口', reason: '转人工意图遗漏', trace_id: 'tr_0717_003' }
    ]
  },
  {
    id: 'DATA-003', version: 'v3.0', name: '金融知识库回归集_v3', count: 860, type: 'Agent', target: '智能客服 Agent',
    fields: ['query', 'context', 'expected_answer'], sourceType: 'file', sourceLabel: '上传本地文件', updatedAt: '2026-07-28 14:40:00', quality: '高',
    description: '用于验证金融知识库召回与问答表现的标准回归数据。',
    fieldDefinitions: [
      { name: 'query', type: 'text' },
      { name: 'context', type: 'text' },
      { name: 'expected_answer', type: 'text' }
    ],
    previewRows: [
      { query: '理财产品的风险等级如何划分', context: '风险等级由低到高分为 R1 至 R5。', expected_answer: '说明 R1-R5 风险等级及适配人群。' },
      { query: '基金赎回到账需要多久', context: '货币基金通常 T+1，其他基金以产品规则为准。', expected_answer: '按产品类型说明预计到账时间。' }
    ]
  }
];
window.__evaluationDatasets = evaluationDatasets;

function nextDatasetId() {
  const ids = [...evaluationDatasets, ...(window.EvalAssets?.datasets || [])]
    .map((dataset) => Number(String(dataset.id).match(/^DATA-(\d+)$/)?.[1]))
    .filter(Number.isFinite);
  return `DATA-${String(Math.max(0, ...ids) + 1).padStart(3, '0')}`;
}

function versionedDataset(dataset, summary = '数据内容更新') {
  return window.EvalVersioning.recordVersion(dataset, { summary });
}

function persistDataset(dataset, index = -1) {
  if (index >= 0) evaluationDatasets.splice(index, 1, dataset);
  else evaluationDatasets.unshift(dataset);
  syncSharedDataset(dataset);
  return dataset;
}

function syncSharedDataset(dataset) {
  const shared = window.EvalAssets?.datasets;
  if (!shared || !dataset.id) return;
  const index = shared.findIndex((item) => item.id === dataset.id);
  const existing = index >= 0 ? shared[index] : null;
  const types = dataset.types || [...new Set([...(dataset.type ? [dataset.type] : []), ...(existing?.types || [])])];
  const snapshot = { id: dataset.id, version: dataset.version || 'v1.0', name: dataset.name, types: types.length ? types : ['Agent'], source: dataset.sourceLabel, snapshotId: `${dataset.id}@${dataset.version || 'v1.0'}`, fields: dataset.fields };
  if (index >= 0) shared[index] = snapshot;
  else shared.unshift(snapshot);
}

function datasetEscape(value) {
  return String(value == null ? '' : value).replace(/[&<>"']/g, (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char]);
}

function getDataset(index) {
  const target = Number.isInteger(Number(index)) ? Number(index) : 0;
  return evaluationDatasets[target] || evaluationDatasets[0];
}

function datasetFieldDefinitions(dataset) {
  return (dataset.fieldDefinitions && dataset.fieldDefinitions.length ? dataset.fieldDefinitions : dataset.fields.map((name) => ({ name, type: 'text' })))
    .map((field) => ({ name: field.name, type: field.type || 'text' }));
}

function datasetsPage() {
  return h`<div class="content-narrow eval-page">
    ${pageHead('评测数据集')}
    ${filterBar([filterInput('搜索关键词', '请输入数据集名称/数据集描述'), ], `<button class="btn primary" onclick="newDataset()">+ 新建数据集</button>`, { hideAdvanced: true })}
    <div class="table-scroll"><table class="table eval-table dataset-list-table"><thead><tr><th>数据集名称</th><th>数据集描述</th><th>条数</th><th>更新时间</th><th>操作</th></tr></thead><tbody>
      ${evaluationDatasets.map((dataset, index) => datasetRow(dataset, index)).join('')}
    </tbody></table></div>
  </div>`;
}

function datasetRow(dataset, index) {
  return `<tr><td title="${datasetEscape(dataset.name)}"><button class="link dataset-name" onclick="openDatasetDetail(${index})">${datasetEscape(dataset.name)}</button></td><td class="dataset-description-cell" title="${datasetEscape(dataset.description)}">${datasetEscape(dataset.description || '—')}</td><td>${dataset.count}</td><td>${dataset.updatedAt || '-'}</td><td class="dataset-actions"><button class="link" onclick="editDataset(${index})">编辑</button><button class="link danger-link" onclick="deleteDataset(${index})">删除</button></td></tr>`;
}

function datasetDetailPage(index) {
  const selectedIndex = index == null ? Number(window.EvalState.selectedDatasetIndex || 0) : index;
  const dataset = getDataset(selectedIndex);
  window.EvalState.selectedDatasetIndex = selectedIndex;
  return h`<div class="content-narrow eval-page dataset-detail-page">
    ${pageHead('数据集详情', '', '评测数据集', datasetEscape(dataset.name))}
    <section class="eval-section dataset-detail-overview-section"><div class="dataset-detail-summary"><div><span>数据集名称</span><b>${datasetEscape(dataset.name)}</b></div><div class="dataset-detail-description"><span>数据集描述</span><b title="${datasetEscape(dataset.description)}">${datasetEscape(dataset.description)}</b></div></div><div class="section-head dataset-detail-preview-head"><span>数据预览</span></div>${datasetPreviewTable(dataset)}</section>
  </div>`;
}

function datasetPageRows(dataset, limit = 10) {
  const rows = [...dataset.previewRows];
  const targetRows = Math.min(limit, Math.max(1, dataset.count));
  while (rows.length < targetRows) {
    const number = rows.length + 1;
    rows.push(Object.fromEntries(dataset.fields.map((field, index) => [field, index === 0 ? `第 ${number} 条样例数据` : `${field} 示例值`])));
  }
  return rows.slice(0, limit);
}


function datasetPreviewTable(dataset) {
  const fields = dataset.fields;
  return `<section class="eval-section dataset-preview-section"><div class="table-scroll"><table class="table compact-table dataset-preview-table" data-total="${dataset.count}"><thead><tr>${fields.map((field) => `<th>${datasetEscape(field)}</th>`).join('')}</tr></thead><tbody>${datasetPageRows(dataset, dataset.count).map((row) => `<tr>${fields.map((field) => `<td title="${datasetEscape(row[field])}">${field === 'trace_id' ? `<button class="link" onclick="showToast('已打开 ${datasetEscape(row[field])} 的 Trace 链路')">${datasetEscape(row[field])}</button>` : datasetEscape(row[field])}</td>`).join('')}</tr>`).join('')}</tbody></table></div></section>`;
}

function defaultDatasetDraft(source = 'visual') {
  return {
    name: '', description: '', source, traceApp: '金融客服Agent', traceSet: '近 7 日高频会话（120 条）', files: [], fileError: '',
    fields: [
      { name: 'input', type: 'text' },
      { name: 'output', type: 'text' },
      { name: 'expected_output', type: 'text' }
    ]
  };
}

function defaultNewDatasetDraft() {
  return {
    name: '',
    description: '',
    newFile: null,
    newFileError: '',
    previewFields: [],
    previewRows: [],
    previewCount: 0
  };
}

function currentDatasetDraft() {
  if (!window.EvalState.datasetDraft) window.EvalState.datasetDraft = defaultDatasetDraft();
  return window.EvalState.datasetDraft;
}

function currentNewDatasetDraft() {
  if (!window.EvalState.datasetDraft || !Object.prototype.hasOwnProperty.call(window.EvalState.datasetDraft, 'newFile')) window.EvalState.datasetDraft = defaultNewDatasetDraft();
  return window.EvalState.datasetDraft;
}

function datasetEditRows(draft, dataset) {
  const rows = draft.dataRows && draft.dataRows.length ? draft.dataRows : datasetPageRows(dataset, 24);
  return `<div class="table-scroll dataset-edit-data-table-scroll"><table class="table compact-table dataset-edit-data-table"><thead><tr>${dataset.fields.map((field) => `<th>${datasetEscape(field)}</th>`).join('')}<th>\u64cd\u4f5c</th></tr></thead><tbody>${rows.map((row, rowIndex) => `<tr>${dataset.fields.map((field) => `<td><input class="form-control" data-field="${datasetEscape(field)}" value="${datasetEscape(row[field] || '')}" onchange="updateDatasetEditRow(${rowIndex}, this.dataset.field, this.value)" /></td>`).join('')}<td><button class="link danger-link" onclick="deleteDatasetEditRow(${rowIndex})">\u5220\u9664</button></td></tr>`).join('')}</tbody></table></div>`;
}

function datasetEditDataStep(draft, dataset) {
  const files = draft.editFiles || [];
  const error = draft.fileError ? `<span class="dataset-upload-error">${datasetEscape(draft.fileError)}</span>` : '';
  return `<section class="eval-section dataset-data-edit-section"><div class="section-head"><span>\u7f16\u8f91\u6570\u636e</span></div>${datasetEditRows(draft, dataset)}<div class="dataset-edit-inline-actions"><button class="link dataset-add-row" onclick="addDatasetEditRow()">＋ \u65b0\u589e\u6570\u636e</button><div class="dataset-file-picker-row"><label class="dataset-file-picker"><input type="file" multiple accept=".xlsx,.xls,.csv" onchange="selectDatasetEditFiles(this)" /><span>\u9009\u62e9\u672c\u5730\u6587\u4ef6</span></label><span class="dataset-upload-hint">\u652f\u6301 Excel\u3001CSV\u3001\uff1b\u591a\u4e2a\u6587\u4ef6\u5b57\u6bb5\u7ed3\u6784\u9700\u4e0e\u5f53\u524d\u6570\u636e\u96c6\u4fdd\u6301\u4e00\u81f4</span>${error}</div></div>${datasetFileList(files, 'removeDatasetEditFile', dataset.fields.join(' / '))}</section>`;
}

function datasetEditDataStep(draft, dataset) {
  const pending = draft.editFiles?.length ? `<div class="dataset-edit-pending-import"><span>待保存文件：<b>${datasetEscape(draft.editFiles[0].name)}</b></span><span>添加方式：${draft.editImportMode === 'overwrite' ? '覆盖' : '追加'}</span><button class="link danger-link" onclick="clearDatasetAppendDraft()">移除</button></div>` : '';
  return `<section class="eval-section dataset-data-edit-section"><div class="section-head"><span>编辑数据</span><button class="btn" onclick="openDatasetAppendDrawer()">添加数据</button></div>${pending}${datasetEditRows(draft, dataset)}</section>`;
}

function datasetAppendDrawer() {
  const drawer = window.EvalState.datasetAppendDrawer;
  if (!drawer) return '';
  const error = drawer.error ? `<div class="dataset-form-error">${datasetEscape(drawer.error)}</div>` : '';
  const file = drawer.file;
  return `<div class="drawer-layer dataset-append-drawer-layer" role="presentation"><section class="drawer dataset-append-drawer dataset-new-page" role="dialog" aria-modal="true" aria-label="添加数据"><div class="drawer-header"><h2 class="drawer-title">添加数据</h2><button class="drawer-close" aria-label="关闭" onclick="closeDatasetAppendDrawer()"><svg class="drawer-close-icon" viewBox="0 0 1024 1024" aria-hidden="true"><path d="M571.951 512.377l275.876-275.876c15.957-16.52 15.729-42.782-0.513-59.023-16.241-16.242-42.503-16.47-59.024-0.513L512.414 452.798 236.538 176.965A42.114 42.114 0 1 0 176.96 236.5l275.918 275.876L176.96 788.253a42.129 42.129 0 1 0 59.58 59.58l275.875-275.919L788.29 847.832c16.453 16.441 43.118 16.432 59.558-0.02 16.44-16.453 16.431-43.118-0.02-59.559L571.992 512.377h-0.042z" /></svg></button></div><div class="drawer-body"><section class="eval-section"><div class="section-head"><span>上传数据文件</span></div><div class="dataset-reference-upload"><label class="dataset-reference-dropzone"><input type="file" accept=".xlsx,.xls,.csv" onchange="selectDatasetAppendFile(this)" /><span class="dataset-reference-upload-link">上传文件</span><i>/</i><span>拖拽到此区域</span></label><div class="dataset-reference-hint">上传格式支持 Excel（xls、xlsx）或 CSV（csv）</div><div class="dataset-reference-template">请根据模板填写后上传，<button class="link" onclick="downloadDatasetTemplate()">模板下载</button></div>${file ? `<div class="dataset-new-file-status"><span class="dataset-file-name">${datasetEscape(file.name)}</span><span class="dataset-file-pass">文件已选择</span><button class="link danger-link" onclick="removeDatasetAppendFile()">移除</button></div>` : ''}${error}</div></section><section class="eval-section"><div class="section-head"><span>添加方式</span></div><div class="dataset-append-methods" role="radiogroup" aria-label="添加方式"><label><input type="radio" name="dataset-append-mode" value="append" ${drawer.mode === 'append' ? 'checked' : ''} onchange="selectDatasetAppendMode('append')" /><span>追加</span><small>保留现有数据，将上传内容追加到数据集末尾</small></label><label><input type="radio" name="dataset-append-mode" value="overwrite" ${drawer.mode === 'overwrite' ? 'checked' : ''} onchange="selectDatasetAppendMode('overwrite')" /><span>覆盖</span><small>使用上传文件内容替换当前数据集内容</small></label></div></section></div><div class="drawer-footer"><button class="btn primary" onclick="confirmDatasetAppend()" ${file ? '' : 'disabled'}>确认添加</button><button class="btn" onclick="closeDatasetAppendDrawer()">取消</button></div></section></div>`;
}

function newDatasetPreview(draft) {
  if (!draft.newFile) {
    return `<div class="dataset-new-preview-empty"><b>上传文件后预览数据</b><span>系统将展示文件字段和前 10 条样例数据。</span></div>`;
  }
  if (!draft.previewFields.length) {
    return `<div class="dataset-new-preview-empty"><b>文件已上传，正在准备预览</b><span>${datasetEscape(draft.newFile.name)}</span></div>`;
  }
  const rows = draft.previewRows.slice(0, 10);
  return `<div class="table-scroll"><table class="table compact-table dataset-new-preview-table" data-no-pagination="true"><thead><tr>${draft.previewFields.map((field) => `<th>${datasetEscape(field)}</th>`).join('')}</tr></thead><tbody>${rows.map((row) => `<tr>${draft.previewFields.map((field) => `<td title="${datasetEscape(row[field] || '')}">${datasetEscape(row[field] || '')}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;
}

function datasetNewPage() {
  const draft = currentNewDatasetDraft();
  const error = draft.newFileError || window.EvalState.datasetFormError;
  const errorNode = error ? `<div class="dataset-form-error">${datasetEscape(error)}</div>` : '';
  return h`<div class="content-narrow eval-page task-new-page dataset-form-page dataset-new-page">
    ${pageHead('新建数据集', '', '评测数据集')}
    <section class="eval-section"><div class="section-head"><span>基础信息</span></div><div class="keen-form-grid dataset-form-grid dataset-new-basic-grid"><div class="keen-form-row${window.EvalState.datasetFormErrorField === 'name' ? ' is-error' : ''}"><label><i>*</i>数据集名称</label><div><input class="form-control form-editor-control" value="${datasetEscape(draft.name)}" oninput="updateDatasetDraft('name', this.value)" placeholder="请输入数据集名称" /></div></div><div class="keen-form-row dataset-new-description-row"><label>数据集描述</label><div><textarea class="form-control form-editor-control dataset-description-textarea" oninput="updateDatasetDraft('description', this.value)" placeholder="请输入数据集用途与内容说明">${datasetEscape(draft.description)}</textarea></div></div></div></section>
    <section class="eval-section"><div class="section-head"><span>上传数据文件</span></div><div class="dataset-reference-upload"><label class="dataset-reference-dropzone"><input type="file" accept=".xlsx,.xls,.csv" onchange="selectDatasetNewFile(this)" /><span class="dataset-reference-upload-link">上传文件</span><i>/</i><span>拖拽到此区域</span></label><div class="dataset-reference-hint">上传格式支持 Excel（xls、xlsx）或 CSV（csv）</div><div class="dataset-reference-template">请根据模板填写后上传，<button class="link" onclick="downloadDatasetTemplate()">模板下载</button></div>${draft.newFile ? `<div class="dataset-new-file-status"><span class="dataset-file-name">${datasetEscape(draft.newFile.name)}</span><span class="dataset-file-pass">文件已选择</span><button class="link danger-link" onclick="removeDatasetNewFile()">移除</button></div>` : ''}${errorNode}</div></section>
    <section class="eval-section"><div class="section-head"><span>数据预览</span></div><div class="dataset-new-preview">${newDatasetPreview(draft)}</div></section>
    <div class="form-footer editor-page-footer"><button class="btn" onclick="setRoute('datasets')">取消</button><button class="btn primary" onclick="saveNewDataset()" ${draft.newFile ? '' : 'disabled'}>创建数据集</button></div>
  </div>`;
}

function datasetFormPage() {
  const draft = currentDatasetDraft();
  const dataset = getDataset(window.EvalState.selectedDatasetIndex || 0);
  const error = window.EvalState.datasetFormError ? `<div class="dataset-form-error">${datasetEscape(window.EvalState.datasetFormError)}</div>` : '';
  const basicInfo = `<section class="eval-section"><div class="section-head"><span>基础信息</span></div><div class="keen-form-grid dataset-form-grid"><div class="keen-form-row${window.EvalState.datasetFormErrorField === 'name' ? ' is-error' : ''}"><label><i>*</i>数据集名称</label><div><input class="form-control form-editor-control" value="${datasetEscape(draft.name)}" oninput="updateDatasetDraft('name', this.value)" placeholder="请输入数据集名称" /></div></div><div class="keen-form-row dataset-edit-description-row"><label>数据集描述</label><div><textarea class="form-control form-editor-control dataset-description-textarea" oninput="updateDatasetDraft('description', this.value)" placeholder="请输入数据集用途与内容说明">${datasetEscape(draft.description)}</textarea></div></div></div></section>`;
  return h`<div class="content-narrow eval-page task-new-page dataset-form-page is-edit dataset-edit-page">${pageHead('编辑数据集', '', '评测数据集')}${basicInfo}${datasetEditDataStep(draft, dataset)}${error}<div class="form-footer editor-page-footer"><button class="btn" onclick="setRoute('datasets')">取消</button><button class="btn primary" onclick="saveDatasetForm('edit')">保存</button></div>${datasetAppendDrawer()}</div>`;
}

function validDatasetFiles(fileList, schemaText) {
  const validExtensions = /\.(xlsx|xls|csv)$/i;
  const files = Array.from(fileList || []);
  if (!files.length) return { files: [], error: '' };
  const invalid = files.find((file) => !validExtensions.test(file.name));
  if (invalid) return { files: [], error: '文件格式不支持，请上传 Excel、CSV 文件。' };
  const incompatible = files.find((file) => /mismatch|inconsistent|结构不一致/i.test(file.name));
  if (incompatible) return { files: [], error: `“${incompatible.name}”的字段结构与首个文件不一致。` };
  return { files: files.map((file) => ({ name: file.name, schemaText })), error: '' };
}

window.openDatasetDetail = function(index) { window.EvalState.selectedDatasetIndex = index; window.EvalState.datasetDetailTab = 'basic'; setRoute('dataset-detail'); };
window.switchDatasetDetailTab = function(tab) { window.EvalState.datasetDetailTab = tab; window.EvalRuntime.render(); };
window.exportDataset = function(index) { showToast(`已开始导出「${getDataset(index).name}」`); };
window.newDataset = function() { window.EvalState.datasetDraft = defaultNewDatasetDraft(); window.EvalState.datasetFormStep = 1; window.EvalState.datasetEditStep = 1; window.EvalState.datasetFormError = ''; window.EvalState.datasetFormErrorField = ''; setRoute('dataset-new'); };
window.deleteDataset = function(index) {
  const dataset = getDataset(index);
  if (!dataset) return;
  // L-B22：原生 window.confirm 换成标准确认弹窗（确认弹窗.md §3/§5）
  window.kjConfirm({
    title: '删除数据集',
    message: `确认删除数据集“${dataset.name}”？删除后不可恢复。`,
    confirmText: '删除',
    cancelText: '取消',
    onConfirm: () => deleteDatasetConfirmed(index)
  });
};

function deleteDatasetConfirmed(index) {
  const dataset = getDataset(index);
  if (!dataset) return;
  evaluationDatasets.splice(Number(index), 1);
  const shared = window.EvalAssets?.datasets;
  if (Array.isArray(shared)) {
    const sharedIndex = shared.findIndex((item) => item.id === dataset.id);
    if (sharedIndex >= 0) shared.splice(sharedIndex, 1);
  }
  window.EvalState.selectedDatasetIndex = 0;
  showToast('数据集已删除');
  window.EvalRuntime.render();
};
window.editDataset = function(index) {
  const dataset = getDataset(index); window.EvalState.selectedDatasetIndex = index;
  window.EvalState.datasetEditStep = 1; window.EvalState.datasetFormStep = 1;
  window.EvalState.datasetDraft = { name: dataset.name, description: dataset.description, source: dataset.sourceType, initialSource: dataset.sourceType, traceApp: dataset.traceApp || '\u91d1\u878d\u5ba2\u670dAgent', traceSet: dataset.traceSet || '\u8fd1 7 \u65e5\u9ad8\u9891\u4f1a\u8bdd\uff08120 \u6761\uff09', files: [], editFiles: [], editImportMode: 'append', pendingImportPreview: null, fileError: '', fields: datasetFieldDefinitions(dataset), dataRows: datasetPageRows(dataset, 24).map((row) => ({ ...row })) };
  window.EvalState.datasetFormError = ''; window.EvalState.datasetFormErrorField = ''; setRoute('dataset-edit');
};
window.openDatasetAppendDrawer = function() { window.EvalState.datasetAppendDrawer = { mode: 'append', file: null, preview: null, error: '' }; window.EvalRuntime.render(); };
window.closeDatasetAppendDrawer = function() { window.EvalState.datasetAppendDrawer = null; window.EvalRuntime.render(); };
window.selectDatasetAppendMode = function(mode) { const drawer = window.EvalState.datasetAppendDrawer; if (!drawer) return; drawer.mode = mode === 'overwrite' ? 'overwrite' : 'append'; window.EvalRuntime.render(); };
window.removeDatasetAppendFile = function() { const drawer = window.EvalState.datasetAppendDrawer; if (!drawer) return; drawer.file = null; drawer.preview = null; drawer.error = ''; window.EvalRuntime.render(); };
window.selectDatasetAppendFile = function(input) {
  const drawer = window.EvalState.datasetAppendDrawer;
  const file = input?.files?.[0];
  if (!drawer || !file) return;
  const extension = String(file.name || '').split('.').pop().toLowerCase();
  if (file.size != null && Number(file.size) === 0) { drawer.file = null; drawer.preview = null; drawer.error = '文件为空，请上传包含数据内容的文件。'; input.value = ''; window.EvalRuntime.render(); return; }
  if (!['xlsx', 'xls', 'csv'].includes(extension)) { drawer.file = null; drawer.error = '文件格式不支持，请上传 Excel（.xlsx、.xls）或 CSV（.csv）文件。'; input.value = ''; window.EvalRuntime.render(); return; }
  drawer.file = { name: file.name, size: file.size || 0, extension };
  drawer.error = '';
  const applyPreview = (preview) => { drawer.preview = preview; window.EvalRuntime.render(); };
  if (extension === 'csv' && typeof FileReader === 'function') { const reader = new FileReader(); reader.onload = () => { const preview = parseCsvPreview(reader.result); drawer.error = preview.error || ''; applyPreview(preview.error ? null : preview); }; reader.onerror = () => { drawer.error = '文件读取失败，请重新上传文件。'; applyPreview(null); }; reader.readAsText(file, 'utf-8'); } else applyPreview(fallbackNewDatasetPreview());
  input.value = '';
};
window.clearDatasetAppendDraft = function() { const draft = currentDatasetDraft(); draft.editFiles = []; draft.editImportMode = 'append'; draft.pendingImportPreview = null; window.EvalRuntime.render(); };
window.confirmDatasetAppend = function() {
  const drawer = window.EvalState.datasetAppendDrawer;
  if (!drawer?.file || drawer.error) { if (drawer) { drawer.error = drawer.error || '请上传一个 Excel 或 CSV 文件'; window.EvalRuntime.render(); } return; }
  /* 覆盖方式需二次确认：改用标准确认弹窗 kjConfirm，replace 浏览器原生 confirm()
     —— 《确认弹窗》§1 L29「禁止浏览器原生 confirm()」；§2 L35-47 唯一结构；
        §3 L63 面板 420px、§3 L65 标题 16/24/700、§3 L67 按钮区右对齐；
        §2 L54 次要动作（取消）在左、主操作在右。
     覆写是不可逆动作，符合 §1 L15「在执行破坏性或不可逆命令前」的适用场景。
     主按钮文案用动作词「确定覆盖」（§110-113「主按钮用动作词」）。 */
  if (drawer.mode === 'overwrite') {
    window.kjConfirm({
      title: '覆盖数据集内容',
      message: `确认覆盖数据集“${currentDatasetDraft().name || getDataset(window.EvalState.selectedDatasetIndex || 0)?.name || ''}”？上传文件将替换当前数据集内容，并在保存时生成新的数据集版本。`,
      confirmText: '确定覆盖',
      cancelText: '取消',
      onConfirm: () => applyDatasetAppend(drawer),
    });
    return;
  }
  applyDatasetAppend(drawer);
};
/* 追加/覆盖的实际写入逻辑（原逻辑原样保留，仅从 confirmDatasetAppend 中抽出，
   以便确认弹窗的回调在用户点「确定覆盖」后再执行，行为与原来一致）。 */
function applyDatasetAppend(drawer) {
  const draft = currentDatasetDraft();
  draft.editFiles = [{ name: drawer.file.name, schemaText: '按当前数据集字段结构校验' }];
  draft.editImportMode = drawer.mode || 'append';
  draft.pendingImportPreview = drawer.preview || fallbackNewDatasetPreview();
  window.EvalState.datasetAppendDrawer = null;
  showToast(`已选择${draft.editImportMode === 'overwrite' ? '覆盖' : '追加'}方式，保存后生成新版本`);
  window.EvalRuntime.render();
}
window.updateDatasetEditRow = function(rowIndex, field, value) { const draft = currentDatasetDraft(); if (!draft.dataRows?.[rowIndex]) return; draft.dataRows[rowIndex][field] = value; };
window.addDatasetEditRow = function() { const draft = currentDatasetDraft(); const dataset = getDataset(window.EvalState.selectedDatasetIndex || 0); draft.dataRows = draft.dataRows || []; draft.dataRows.push(Object.fromEntries(dataset.fields.map((field) => [field, '']))); window.EvalRuntime.render(); };
window.deleteDatasetEditRow = function(index) {
  const draft = currentDatasetDraft();
  if (!draft.dataRows || draft.dataRows.length <= 1) { showToast('\u81f3\u5c11\u4fdd\u7559\u4e00\u6761\u6570\u636e'); return; }
  // L-B22：行内删除补二次确认（确认弹窗.md §1「执行破坏性或不可逆命令前」）
  const row = draft.dataRows[index] || {};
  const dataset = getDataset(window.EvalState.selectedDatasetIndex || 0);
  const key = (dataset.fields || [])[0];
  const label = key && row[key] ? String(row[key]).slice(0, 24) : `第 ${index + 1} 行`;
  window.kjConfirm({
    title: '删除数据行',
    message: `确认删除数据行“${label}”？删除后需重新保存数据集才会生效。`,
    confirmText: '删除',
    cancelText: '取消',
    onConfirm: () => {
      const current = currentDatasetDraft();
      if (!current.dataRows || current.dataRows.length <= 1) { showToast('\u81f3\u5c11\u4fdd\u7559\u4e00\u6761\u6570\u636e'); return; }
      current.dataRows.splice(index, 1);
      window.EvalRuntime.render();
    }
  });
};
window.selectDatasetEditFiles = function(input) { const draft = currentDatasetDraft(); const dataset = getDataset(window.EvalState.selectedDatasetIndex || 0); const selected = validDatasetFiles(input.files, dataset.fields.join(' / ')); draft.fileError = selected.error; if (!selected.error) { const names = new Set((draft.editFiles || []).map((file) => file.name)); draft.editFiles = [...(draft.editFiles || []), ...selected.files.filter((file) => !names.has(file.name))]; } input.value = ''; window.EvalRuntime.render(); };
window.removeDatasetEditFile = function(index) { const draft = currentDatasetDraft(); (draft.editFiles || []).splice(index, 1); draft.fileError = ''; window.EvalRuntime.render(); };
window.updateDatasetDraft = function(key, value) {
  currentDatasetDraft()[key] = value;
  // 用户开始修改即撤下该字段的错误标记（错误只在提交失败时存在，校验逻辑不变）
  if (window.EvalState.datasetFormErrorField) {
    window.EvalState.datasetFormErrorField = '';
    window.EvalState.datasetFormError = '';
    const row = document.querySelector('.keen-form-row.is-error');
    if (row) row.classList.remove('is-error');
    const banner = document.querySelector('.dataset-form-error');
    if (banner) banner.style.display = 'none';
  }
};
window.downloadDatasetTemplate = function() {
  if (typeof Blob === 'undefined' || typeof URL === 'undefined' || !URL.createObjectURL) { showToast('模板下载功能当前不可用'); return; }
  const content = '\ufeffinput,expected_output,tag\n查询订单退款进度,返回退款节点和预计到账时间,退款咨询\n';
  const link = document.createElement('a');
  link.href = URL.createObjectURL(new Blob([content], { type: 'text/csv;charset=utf-8' }));
  link.download = '评测数据集模板.csv';
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 0);
};
function parseCsvPreview(text) {
  const allLines = String(text || '').replace(/^\ufeff/, '').split(/\r?\n/).filter((line) => line.trim());
  const lines = allLines.slice(0, 11);
  const parseLine = (line) => line.split(/,(?=(?:(?:[^\"]*\"){2})*[^\"]*$)/).map((value) => value.trim().replace(/^\"|\"$/g, '').replace(/\"\"/g, '\"'));
  if (!lines.length) return { fields: [], rows: [], count: 0, error: '文件为空，请上传包含表头和数据内容的文件。' };
  const rawFields = parseLine(lines[0]);
  if (!rawFields.length || rawFields.some((field) => !field)) return { fields: [], rows: [], count: 0, error: '文件字段不能为空，请检查首行表头。' };
  if (new Set(rawFields.map((field) => field.toLowerCase())).size !== rawFields.length) return { fields: [], rows: [], count: 0, error: '文件字段不能重复，请检查首行表头。' };
  const fields = rawFields;
  const allDataLines = allLines.slice(1);
  const invalidRow = allDataLines.find((line) => parseLine(line).length > fields.length);
  if (invalidRow) return { fields: [], rows: [], count: 0, error: '文件数据列数与首行表头不一致，请检查字段内容。' };
  const rows = lines.slice(1).map((line) => { const values = parseLine(line); return Object.fromEntries(fields.map((field, index) => [field, values[index] || ''])); });
  if (!allDataLines.length) return { fields, rows: [], count: 0, error: '文件中没有可预览的数据，请至少保留一条数据。' };
  return { fields, rows, count: allDataLines.length };
}
function fallbackNewDatasetPreview() {
  const seed = [
    ['查询订单退款进度', '返回退款节点和预计到账时间', '退款咨询'],
    ['如何修改绑定手机号', '说明身份验证和修改步骤', '账户管理'],
    ['信用卡还款后额度何时恢复', '说明入账时间与额度恢复规则', '信用卡'],
    ['转账失败扣款会自动退回吗', '说明退回时效并提供查询入口', '转账异常'],
    ['如何查询最近一笔交易', '说明查询入口和筛选方式', '交易查询'],
    ['忘记支付密码怎么办', '说明身份验证和密码重置流程', '账户安全'],
    ['银行卡被锁如何处理', '说明解锁路径与人工入口', '账户管理'],
    ['退款超过承诺时间怎么办', '说明核查路径和后续处理方式', '退款咨询'],
    ['如何开具交易证明', '说明申请入口、所需信息和获取方式', '证明申请'],
    ['转账限额如何调整', '说明限额规则和调整路径', '转账咨询']
  ];
  return { fields: ['input', 'expected_output', 'tag'], rows: seed.map(([input, expected_output, tag]) => ({ input, expected_output, tag })), count: 120 };
}
window.selectDatasetNewFile = function(input) {
  const draft = currentNewDatasetDraft();
  const file = input?.files?.[0];
  if (!file) return;
  const extension = String(file.name || '').split('.').pop().toLowerCase();
  if (file.size != null && Number(file.size) === 0) {
    draft.newFile = null; draft.newFileError = '文件为空，请上传包含数据内容的文件。'; input.value = ''; window.EvalRuntime.render(); return;
  }
  if (!['xlsx', 'xls', 'csv'].includes(extension)) {
    draft.newFile = null; draft.newFileError = '文件格式不支持，请上传 Excel（.xlsx、.xls）或 CSV（.csv）文件。'; input.value = ''; window.EvalRuntime.render(); return;
  }
  draft.newFile = { name: file.name, size: file.size || 0, extension };
  draft.newFileError = '';
  const applyPreview = (preview) => { draft.previewFields = preview.error ? [] : preview.fields; draft.previewRows = preview.error ? [] : preview.rows; draft.previewCount = preview.error ? 0 : preview.count; draft.newFileError = preview.error || ''; window.EvalRuntime.render(); };
  if (extension === 'csv' && typeof FileReader === 'function') {
    const reader = new FileReader(); reader.onload = () => applyPreview(parseCsvPreview(reader.result)); reader.onerror = () => applyPreview({ fields: [], rows: [], count: 0, error: '文件读取失败，请重新上传文件。' }); reader.readAsText(file, 'utf-8');
  } else {
    applyPreview(fallbackNewDatasetPreview());
  }
  input.value = '';
};
window.removeDatasetNewFile = function() { const draft = currentNewDatasetDraft(); draft.newFile = null; draft.newFileError = ''; draft.previewFields = []; draft.previewRows = []; draft.previewCount = 0; window.EvalRuntime.render(); };
window.saveDatasetForm = function() {
  const draft = currentDatasetDraft();
  const name = String(draft.name || '').trim();
  const existingIndex = Number(window.EvalState.selectedDatasetIndex || 0);
  const existing = getDataset(existingIndex);
  if (!name) {
    window.EvalState.datasetFormError = '请填写数据集名称';
    // 只标记哪个字段出错，供 CSS 画 danger 边框（表单页.md §8 L422；校验逻辑本身不变）
    window.EvalState.datasetFormErrorField = 'name';
    window.EvalRuntime.render();
    return;
  }
  const rows = (draft.dataRows && draft.dataRows.length ? draft.dataRows : existing.previewRows).map((row) => Object.fromEntries(existing.fields.map((field) => [field, row[field] ?? ''])));
  const importedCount = (draft.editFiles || []).length * 20;
  const importedPreview = draft.pendingImportPreview?.rows?.length ? draft.pendingImportPreview.rows : null;
  const importMode = draft.editImportMode === 'overwrite' ? '覆盖' : '追加';
  const nextRows = importedPreview ? importedPreview.slice(0, 10) : rows.slice(0, 10);
  const nextCount = importedPreview && importMode === '覆盖' ? draft.pendingImportPreview.count : existing.count + importedCount;
  const updated = versionedDataset({ ...existing, name, description: draft.description.trim() || '暂无描述', previewRows: nextRows, count: nextCount, updatedAt: new Date().toISOString().slice(0, 19).replace('T', ' ') }, `${importMode}数据内容更新`);
  persistDataset(updated, existingIndex);
  window.EvalState.datasetFormError = '';
  window.EvalState.datasetFormErrorField = '';
  showToast('数据集已保存');
  setRoute('datasets');
};
window.saveNewDataset = function() {
  const draft = currentNewDatasetDraft();
  const name = String(draft.name || '').trim();
  if (!name) { window.EvalState.datasetFormError = '请填写数据集名称'; window.EvalRuntime.render(); return; }
  if (!draft.newFile) { draft.newFileError = '请上传一个 Excel 或 CSV 文件'; window.EvalRuntime.render(); return; }
  const fallback = fallbackNewDatasetPreview();
  const fields = draft.previewFields.length ? draft.previewFields : fallback.fields;
  const previewRows = draft.previewRows.length ? draft.previewRows : fallback.rows;
  const dataset = { id: nextDatasetId(), version: 'v1.0', name, description: String(draft.description || '').trim() || '暂无描述', count: draft.previewCount || fallback.count, type: 'Agent', target: 'Agent', fields, sourceType: 'file', sourceLabel: '上传本地文件', quality: '待校验', fieldDefinitions: fields.map((field) => ({ name: field, type: 'text' })), updatedAt: new Date().toISOString().slice(0, 16).replace('T', ' '), previewRows };
  persistDataset(dataset);
  window.EvalState.selectedDatasetIndex = 0;
  window.EvalState.datasetFormError = '';
  window.EvalState.datasetFormErrorField = '';
  showToast('数据集已创建');
  setRoute('datasets');
};

window.EvalRuntime.register({ datasets: datasetsPage, 'dataset-detail': datasetDetailPage, 'dataset-new': datasetNewPage, 'dataset-edit': datasetFormPage });
