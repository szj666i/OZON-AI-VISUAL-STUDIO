/* Ozon 智图工坊 · Vue 3 UMD 前端（无打包） */
const { createApp, ref, reactive, computed, onMounted } = Vue;
const { ElMessage, ElMessageBox } = ElementPlus;

const ROUTES = [
  { key: '/dashboard', title: '工作台总览', group: '总览' },
  { key: '/products', title: '商品管理', group: '商品' },
  { key: '/workbench', title: '图片工作台', group: 'AI 生图' },
  { key: '/results', title: '生成结果库', group: 'AI 生图' },
  { key: '/reviews', title: '审核中心', group: 'AI 生图' },
  { key: '/uploads', title: '回传中心', group: 'AI 生图' },
  { key: '/tasks', title: '任务中心', group: '系统' },
  { key: '/logs', title: '同步日志', group: '系统' },
  { key: '/users', title: '用户管理', group: '系统' },
  { key: '/stores', title: '店铺设置', group: '系统' },
];

const App = {
  setup() {
    const user = ref(null);
    const csrf = ref('');
    const loading = ref(true);
    const route = ref(parseHash());
    const loginForm = reactive({ username: '', password: '' });
    const loggingIn = ref(false);

    const stores = ref([]);
    const currentStoreId = ref(Number(localStorage.getItem('current_store_id')) || null);
    const storesLoading = ref(false);
    const storeDialog = ref(false);
    const storeForm = reactive({ store_code: '', store_name: '', client_id: '', api_key: '' });
    const storeSaving = ref(false);
    const health = ref(null);
    const tasks = ref([]);
    const tasksLoading = ref(false);
    const taskStatusFilter = ref('');
    const taskTypeFilter = ref('');
    const users = ref([]);
    const userDialog = ref(false);
    const userSaving = ref(false);
    const userForm = reactive({ username: '', display_name: '', password: '', role: 'operator' });
    const products = ref([]);
    const productTotal = ref(0);
    const productLoading = ref(false);
    const productSearch = ref('');
    const productPage = ref(1);
    const productPageSize = ref(20);
    const syncing = ref(false);
    const productDetail = ref(null);
    const taiji = ref(null);
    const taijiSaving = ref(false);
    const taijiForm = reactive({ base_url: 'https://api.aiyung.cn', api_key: '', is_enabled: false });
    const taijiModels = ref([]);
    const wb = reactive({ imageType: 'main_image', model: 'mock-model', operatorPrompt: '', templateId: null, templateVersionId: null, mock: true, search: '' });
    const wbTemplateVersions = ref([]);
    const promptPreview = ref(null);
    const previewDialog = ref(false);
    const previewLoading = ref(false);
    const wbProducts = ref([]);
    const wbTemplates = ref([]);
    const wbSelected = ref([]);
    const wbLoading = ref(false);
    const wbBatch = ref(null);
    const wbOutputs = ref([]);
    const tplDialog = ref(false);
    const tplForm = reactive({ name: '', image_type: 'main_image', text: '为 {{product_name_ru}} 生成{{image_type}}。\n属性：{{product_attributes}}\n运营要求：{{operator_prompt}}' });
    const outputs = ref([]);
    const outputsLoading = ref(false);
    const includeDiscarded = ref(false);
    const compareDialog = ref(false);
    const compareOutput = ref(null);
    const approveDialog = ref(false);
    const approveTarget = ref(null);
    const checklist = reactive({ subject: true, ratio: true, color: true, text: true, selling: true });
    const reviews = ref([]);
    const reviewsLoading = ref(false);
    const reviewTab = ref('pending');
    const rejectDialog = ref(false);
    const rejectTarget = ref(null);
    const rejectReason = ref('');
    const resultSelected = ref([]);
    const exporting = ref(false);
    const uploadOutputs = ref([]);
    const uploadSelected = ref([]);
    const uploadStrategy = ref('replace_main');
    const uploadPlan = ref(null);
    const uploadLoading = ref(false);
    const logTab = ref('sync');
    const logStatus = ref('');
    const syncLogs = ref([]);
    const apiLogs = ref([]);
    const auditLogs = ref([]);
    const logsLoading = ref(false);
    const uploadJobs = ref([]);
    const uploadJobDetail = ref(null);
    const uploadJobDialog = ref(false);
    const batchDialog = ref(false);
    const batchDetail = ref(null);
    const batches = ref([]);
    const storeAssignDialog = ref(false);
    const storeAssignTarget = ref(null);
    const storeAssignIds = ref([]);
    const allStores = ref([]);
    const taskDetailDialog = ref(false);
    const taskDetail = ref(null);
    const detailDialog = ref(false);
    const nameZhDraft = ref('');
    const passwordDialog = ref(false);
    const passwordTarget = ref(null);
    const newPassword = ref('');

    function parseHash() {
      const h = location.hash.replace(/^#/, '');
      return h && h !== '/' ? h : '/dashboard';
    }

    async function api(path, { method = 'GET', body } = {}) {
      const headers = { 'Content-Type': 'application/json' };
      if (csrf.value) headers['X-CSRF-Token'] = csrf.value;
      const res = await fetch('/api/v1' + path, {
        method, headers, credentials: 'same-origin',
        body: body === undefined ? undefined : JSON.stringify(body),
      });
      let data = {};
      try { data = await res.json(); } catch { /* ignore */ }
      if (!res.ok) {
        const err = new Error(data?.error?.message || `请求失败（HTTP ${res.status}）`);
        err.code = data?.error?.code;
        err.status = res.status;
        throw err;
      }
      return data;
    }

    async function loadMe() {
      try {
        const data = await api('/auth/me');
        user.value = data.user;
        csrf.value = data.csrf_token;
        await afterLogin();
      } catch {
        user.value = null;
      } finally {
        loading.value = false;
      }
    }

    let taskTimer = null;
    function stopTaskTimer() { if (taskTimer) { clearInterval(taskTimer); taskTimer = null; } }
    function startTaskTimer() {
      stopTaskTimer();
      taskTimer = setInterval(() => { if (route.value === '/tasks') loadTasks(); }, 5000);
    }

    async function afterLogin() {
      await loadHealth();
      await loadStores();
      if (currentStoreId.value) localStorage.setItem('current_store_id', String(currentStoreId.value));
      if (route.value === '/products') await loadProducts();
      if (route.value === '/stores' && user.value?.role === 'admin') await loadTaiji();
      if (route.value === '/workbench') await loadWorkbench();
      if (route.value === '/results') await loadOutputs();
      if (route.value === '/reviews') await loadReviews();
      if (route.value === '/uploads') { await loadUploadOutputs(); await loadUploadJobs(); }
      if (route.value === '/tasks') { await loadTasks(); startTaskTimer(); } else stopTaskTimer();
      if (route.value === '/logs') await loadLogs();
      if (route.value === '/users' && user.value?.role === 'admin') await loadUsers();
    }

    async function loadTasks() {
      tasksLoading.value = true;
      try {
        const params = new URLSearchParams({ limit: '100' });
        if (taskStatusFilter.value) params.set('status', taskStatusFilter.value);
        if (taskTypeFilter.value) params.set('type', taskTypeFilter.value);
        const data = await api('/tasks?' + params.toString());
        tasks.value = data.items || [];
      } catch (e) {
        ElMessage.error(e.message);
      } finally {
        tasksLoading.value = false;
      }
    }

    async function cancelTask(row) {
      try { await api(`/tasks/${row.id}/cancel`, { method: 'POST' }); ElMessage.success('已请求取消'); await loadTasks(); }
      catch (e) { ElMessage.error(e.message); }
    }

    async function retryTask(row) {
      try { await api(`/tasks/${row.id}/retry`, { method: 'POST' }); ElMessage.success('已重新排队'); await loadTasks(); }
      catch (e) { ElMessage.error(e.message); }
    }

    async function loadWorkbench() {
      try {
        wbTemplates.value = (await api('/prompt-templates')).items || [];
        await searchWbProducts();
        await loadBatches();
      } catch (e) { ElMessage.error(e.message); }
    }

    async function loadBatches() {
      try {
        const q = currentStoreId.value ? `?store_id=${currentStoreId.value}` : '';
        batches.value = (await api('/generations' + q)).items || [];
      } catch (e) { /* 无店铺时忽略 */ }
    }

    async function searchWbProducts() {
      const q = new URLSearchParams({ search: wb.search || '', limit: '30' });
      if (currentStoreId.value) q.set('store_id', String(currentStoreId.value));
      const data = await api('/products?' + q.toString());
      wbProducts.value = data.items || [];
    }

    function onWbSelection(rows) { wbSelected.value = rows; }

    async function onTemplateChange(id) {
      wb.templateVersionId = null;
      wbTemplateVersions.value = [];
      if (!id) return;
      try {
        const t = await api(`/prompt-templates/${id}`);
        wbTemplateVersions.value = t.template.versions || [];
        wb.templateVersionId = wbTemplateVersions.value[0]?.id || null;
      } catch (e) { ElMessage.error(e.message); }
    }

    async function previewPrompts() {
      if (!wbSelected.value.length) { ElMessage.warning('请先选择商品'); return; }
      previewLoading.value = true;
      try {
        const r = await api('/generations/preview', { method: 'POST', body: {
          store_id: currentStoreId.value || undefined,
          product_ids: wbSelected.value.map((p) => p.id),
          image_type: wb.imageType,
          template_version_id: wb.templateVersionId || null,
          operator_prompt: wb.operatorPrompt,
        } });
        promptPreview.value = r.items || [];
        previewDialog.value = true;
      } catch (e) { ElMessage.error(e.message); }
      finally { previewLoading.value = false; }
    }

    async function cancelBatch() {
      if (!wbBatch.value) return;
      try {
        await api(`/generations/${wbBatch.value.id}/cancel`, { method: 'POST' });
        ElMessage.success('已取消排队子任务');
        await new Promise((r) => setTimeout(r, 800));
        const d = await api(`/generations/${wbBatch.value.id}`);
        wbBatch.value = d.batch;
        wbOutputs.value = d.outputs || [];
      } catch (e) { ElMessage.error(e.message); }
    }

    async function generateImages() {
      if (!wbSelected.value.length) { ElMessage.warning('请先选择商品'); return; }
      wbLoading.value = true;
      wbBatch.value = null;
      wbOutputs.value = [];
      try {
        const r = await api('/generations', { method: 'POST', body: {
          store_id: currentStoreId.value || undefined,
          product_ids: wbSelected.value.map((p) => p.id),
          image_type: wb.imageType,
          model: wb.model,
          template_version_id: wb.templateVersionId || null,
          operator_prompt: wb.operatorPrompt,
          mock: wb.mock,
        } });
        for (let i = 0; i < 90; i += 1) {
          await new Promise((res) => setTimeout(res, 1200));
          const d = await api(`/generations/${r.batch_id}`);
          wbBatch.value = d.batch;
          if (['succeeded', 'failed', 'partially_succeeded', 'cancelled'].includes(d.batch.status)) {
            wbOutputs.value = d.outputs || [];
            ElMessage[d.batch.status === 'succeeded' ? 'success' : 'warning'](`批次${d.batch.status}`);
            break;
          }
        }
      } catch (e) { ElMessage.error(e.message); }
      finally { wbLoading.value = false; await loadBatches(); }
    }

    async function createWbTemplate() {
      try {
        await api('/prompt-templates', { method: 'POST', body: tplForm });
        ElMessage.success('模板已创建');
        tplDialog.value = false;
        wbTemplates.value = (await api('/prompt-templates')).items || [];
      } catch (e) { ElMessage.error(e.message); }
    }

    async function loadUploadOutputs() {
      try {
        const data = await api('/outputs?review_status=approved&limit=100');
        uploadOutputs.value = data.items || [];
      } catch (e) { ElMessage.error(e.message); }
    }

    function onUploadSelection(rows) {
      uploadSelected.value = rows;
      if (rows.length > 1 && new Set(rows.map((r) => r.product_id)).size > 1) {
        ElMessage.warning('一次只能回传一个商品的图片');
      }
    }

    async function previewUpload() {
      if (!uploadSelected.value.length) { ElMessage.warning('请选择审核通过的图片'); return; }
      if (new Set(uploadSelected.value.map((r) => r.product_id)).size > 1) {
        ElMessage.error('请只选择一个商品的图片'); return;
      }
      uploadLoading.value = true;
      try {
        uploadPlan.value = await api('/uploads/preview', { method: 'POST', body: {
          product_id: uploadSelected.value[0].product_id,
          output_ids: uploadSelected.value.map((r) => r.id),
          strategy: uploadStrategy.value,
        } });
        ElMessage.success('预览已生成');
      } catch (e) { ElMessage.error(e.message); }
      finally { uploadLoading.value = false; }
    }

    async function submitUpload() {
      if (!uploadPlan.value) return;
      try {
        await api('/uploads', { method: 'POST', body: {
          product_id: uploadSelected.value[0].product_id,
          output_ids: uploadSelected.value.map((r) => r.id),
          strategy: uploadStrategy.value,
          live: true,
        } });
        ElMessage.success('已提交回传任务');
      } catch (e) { ElMessage.error(e.message); }
    }

    async function openStoreAssign(row) {
      try {
        storeAssignTarget.value = row;
        allStores.value = (await api('/stores')).items || [];
        storeAssignIds.value = (await api(`/users/${row.id}/stores`)).store_ids || [];
        storeAssignDialog.value = true;
      } catch (e) { ElMessage.error(e.message); }
    }

    async function saveStoreAssign() {
      try {
        await api(`/users/${storeAssignTarget.value.id}/stores`, {
          method: 'PUT', body: { store_ids: storeAssignIds.value },
        });
        ElMessage.success('店铺权限已保存');
        storeAssignDialog.value = false;
        await loadUsers();
      } catch (e) { ElMessage.error(e.message); }
    }

    async function openTask(row) {
      try {
        taskDetail.value = await api(`/tasks/${row.id}`);
        taskDetailDialog.value = true;
      } catch (e) { ElMessage.error(e.message); }
    }

    function jsonText(v) {
      try { return JSON.stringify(v, null, 2); } catch { return ''; }
    }

    async function loadUploadJobs() {
      try { uploadJobs.value = (await api('/uploads?limit=20' + (currentStoreId.value ? `&store_id=${currentStoreId.value}` : ''))).items || []; }
      catch (e) { /* 未配置店铺时忽略 */ }
    }

    async function openUploadJob(row) {
      try {
        uploadJobDetail.value = await api(`/uploads/${row.id}`);
        uploadJobDialog.value = true;
      } catch (e) { ElMessage.error(e.message); }
    }

    async function openBatchDetail(id) {
      const target = id || wbBatch.value?.id;
      if (!target) return;
      try {
        batchDetail.value = await api(`/generations/${target}`);
        batchDialog.value = true;
      } catch (e) { ElMessage.error(e.message); }
    }

    async function loadLogs() {
      logsLoading.value = true;
      try {
        if (logTab.value === 'sync') syncLogs.value = (await api('/logs/sync?limit=50'
          + (currentStoreId.value ? `&store_id=${currentStoreId.value}` : '')
          + (logStatus.value ? `&status=${logStatus.value}` : ''))).items || [];
        else if (logTab.value === 'api') apiLogs.value = (await api('/logs/api?limit=100')).items || [];
        else auditLogs.value = (await api('/logs/audit?limit=100')).items || [];
      } catch (e) { ElMessage.error(e.message); }
      finally { logsLoading.value = false; }
    }

    async function retryFailed() {
      if (!wbBatch.value) return;
      try {
        const r = await api(`/generations/${wbBatch.value.id}/retry-failed`, { method: 'POST' });
        ElMessage.success(`已重新排队 ${r.retried} 个子任务`);
        await generateImages();
      } catch (e) { ElMessage.error(e.message); }
    }

    async function openCompare(row) {
      compareOutput.value = row;
      compareDialog.value = true;
      try {
        const detail = await api(`/outputs/${row.id}`);
        compareOutput.value = detail.output;
      } catch (e) { ElMessage.error(e.message); }
    }

    async function toggleFavorite(row) {
      try {
        await api(`/outputs/${row.id}/flags`, { method: 'POST', body: { favorite: !row.is_favorite } });
        await loadOutputs();
      } catch (e) { ElMessage.error(e.message); }
    }

    async function toggleDiscard(row) {
      try {
        await api(`/outputs/${row.id}/flags`, { method: 'POST', body: { discarded: !row.is_discarded } });
        await loadOutputs();
      } catch (e) { ElMessage.error(e.message); }
    }

    function openApprove(row) {
      approveTarget.value = row;
      Object.assign(checklist, { subject: true, ratio: true, color: true, text: true, selling: true });
      approveDialog.value = true;
    }

    async function submitApprove() {
      try {
        await api(`/outputs/${approveTarget.value.id}/review`, {
          method: 'POST', body: { decision: 'approved', checklist: { ...checklist } },
        });
        ElMessage.success('已通过');
        approveDialog.value = false;
        await loadReviews();
      } catch (e) { ElMessage.error(e.message); }
    }

    async function loadReviews() {
      reviewsLoading.value = true;
      try {
        const data = await api(`/reviews/queue?status=${reviewTab.value}&limit=100` + (currentStoreId.value ? `&store_id=${currentStoreId.value}` : ''));
        reviews.value = data.items || [];
      } catch (e) { ElMessage.error(e.message); }
      finally { reviewsLoading.value = false; }
    }

    function openReject(row) {
      rejectTarget.value = row;
      rejectReason.value = '';
      Object.assign(checklist, { subject: true, ratio: true, color: true, text: true, selling: true });
      rejectDialog.value = true;
    }

    async function submitReject() {
      if (!rejectReason.value.trim()) { ElMessage.warning('请填写驳回理由'); return; }
      try {
        await api(`/outputs/${rejectTarget.value.id}/review`, {
          method: 'POST', body: { decision: 'rejected', reason: rejectReason.value, checklist: { ...checklist } },
        });
        ElMessage.success('已驳回');
        rejectDialog.value = false;
        await loadReviews();
      } catch (e) { ElMessage.error(e.message); }
    }

    function onResultSelection(rows) { resultSelected.value = rows; }

    async function exportZip() {
      if (!resultSelected.value.length) { ElMessage.warning('请先选择图片'); return; }
      exporting.value = true;
      try {
        const res = await fetch('/api/v1/outputs/export', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'X-CSRF-Token': csrf.value },
          body: JSON.stringify({ ids: resultSelected.value.map((r) => r.id) }),
        });
        if (!res.ok) throw new Error(`导出失败（HTTP ${res.status}）`);
        const blob = await res.blob();
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url; a.download = 'ozon-images.zip'; a.click();
        URL.revokeObjectURL(url);
      } catch (e) { ElMessage.error(e.message); }
      finally { exporting.value = false; }
    }

    async function loadOutputs() {
      outputsLoading.value = true;
      try { outputs.value = (await api('/outputs?limit=60')).items || []; }
      catch (e) { ElMessage.error(e.message); }
      finally { outputsLoading.value = false; }
    }

    async function loadTaiji() {
      try {
        const data = await api('/taiji/settings');
        taiji.value = data.settings;
        taijiForm.base_url = data.settings.base_url || 'https://api.aiyung.cn';
        taijiForm.is_enabled = data.settings.is_enabled;
        taijiModels.value = (await api('/taiji/models')).items || [];
      } catch (e) { /* 非管理员忽略 */ }
    }

    async function saveTaiji() {
      taijiSaving.value = true;
      try {
        const data = await api('/taiji/settings', { method: 'PUT', body: { ...taijiForm } });
        taiji.value = data.settings;
        taijiForm.api_key = '';
        ElMessage.success('太极配置已保存');
      } catch (e) { ElMessage.error(e.message); }
      finally { taijiSaving.value = false; }
    }

    async function refreshTaijiModels() {
      try {
        const r = await api('/taiji/models/refresh', { method: 'POST' });
        if (r.ok) ElMessage.success(r.message);
        else ElMessage.error(r.message || '模型获取失败');
        taijiModels.value = (await api('/taiji/models')).items || [];
      } catch (e) { ElMessage.error(e.message); }
    }

    async function onStoreChange() {
      localStorage.setItem('current_store_id', String(currentStoreId.value || ''));
      if (route.value === '/products') await loadProducts();
      if (route.value === '/workbench') await loadWorkbench();
      if (route.value === '/reviews') await loadReviews();
      if (route.value === '/uploads') { await loadUploadOutputs(); await loadUploadJobs(); }
      if (route.value === '/logs') await loadLogs();
    }

    async function loadProducts() {
      productLoading.value = true;
      try {
        const q = new URLSearchParams({
          search: productSearch.value,
          limit: String(productPageSize.value),
          offset: String((productPage.value - 1) * productPageSize.value),
        });
        if (currentStoreId.value) q.set('store_id', String(currentStoreId.value));
        const data = await api('/products?' + q.toString());
        products.value = data.items || [];
        productTotal.value = data.total || 0;
      } catch (e) {
        ElMessage.error(e.message);
      } finally {
        productLoading.value = false;
      }
    }

    async function syncProducts() {
      syncing.value = true;
      try {
        const r = await api('/products/sync' + (currentStoreId.value ? `?store_id=${currentStoreId.value}` : ''), { method: 'POST' });
        const taskId = r.task_id;
        ElMessage.success(`同步任务已创建（#${taskId}）`);
        for (let i = 0; i < 60; i += 1) {
          await new Promise((res) => setTimeout(res, 1500));
          const t = await api(`/tasks/${taskId}`);
          if (['succeeded', 'failed', 'cancelled'].includes(t.task.status)) {
            if (t.task.status === 'succeeded') ElMessage.success('商品同步完成');
            else ElMessage.error('同步失败：' + (t.task.last_error?.message || t.task.status));
            break;
          }
        }
        await loadProducts();
      } catch (e) {
        ElMessage.error(e.message);
      } finally {
        syncing.value = false;
      }
    }

    async function openProduct(row) {
      try {
        productDetail.value = (await api(`/products/${row.id}` + (currentStoreId.value ? `?store_id=${currentStoreId.value}` : ''))).product;
        nameZhDraft.value = productDetail.value.name_zh || '';
        detailDialog.value = true;
      } catch (e) { ElMessage.error(e.message); }
    }

    async function saveNameZh() {
      try {
        await api(`/products/${productDetail.value.id}` + (currentStoreId.value ? `?store_id=${currentStoreId.value}` : ''), { method: 'PATCH', body: { name_zh: nameZhDraft.value } });
        productDetail.value.name_zh = nameZhDraft.value;
        ElMessage.success('中文名已保存');
        await loadProducts();
      } catch (e) { ElMessage.error(e.message); }
    }

    async function loadUsers() {
      try { users.value = (await api('/users')).items || []; }
      catch (e) { ElMessage.error(e.message); }
    }

    function openUserDialog() {
      Object.assign(userForm, { username: '', display_name: '', password: '', role: 'operator' });
      userDialog.value = true;
    }

    async function saveUser() {
      userSaving.value = true;
      try {
        await api('/users', { method: 'POST', body: userForm });
        ElMessage.success('用户已创建');
        userDialog.value = false;
        await loadUsers();
      } catch (e) { ElMessage.error(e.message); }
      finally { userSaving.value = false; }
    }

    async function updateUser(row, patch) {
      try { await api(`/users/${row.id}`, { method: 'PATCH', body: patch }); ElMessage.success('已更新'); await loadUsers(); }
      catch (e) { ElMessage.error(e.message); }
    }

    function openPasswordDialog(row) {
      passwordTarget.value = row;
      newPassword.value = '';
      passwordDialog.value = true;
    }

    async function resetPassword() {
      try {
        await api(`/users/${passwordTarget.value.id}/password`, { method: 'POST', body: { newPassword: newPassword.value } });
        ElMessage.success('密码已重置');
        passwordDialog.value = false;
      } catch (e) { ElMessage.error(e.message); }
    }

    function taskStatusText(s) {
      return { queued: '排队中', running: '执行中', succeeded: '成功', failed: '失败',
        retry_wait: '等待重试', cancel_requested: '取消中', cancelled: '已取消', outcome_unknown: '结果未知' }[s] || s;
    }
    function taskStatusType(s) {
      return { queued: 'info', running: 'warning', succeeded: 'success', failed: 'danger',
        retry_wait: 'warning', cancelled: 'info', outcome_unknown: 'danger' }[s] || 'info';
    }

    async function doLogin() {
      if (!loginForm.username || !loginForm.password) {
        ElMessage.warning('请输入用户名和密码');
        return;
      }
      loggingIn.value = true;
      try {
        const data = await api('/auth/login', { method: 'POST', body: loginForm });
        user.value = data.user;
        csrf.value = data.csrf_token;
        ElMessage.success('登录成功');
        location.hash = '#/dashboard';
        route.value = '/dashboard';
        await afterLogin();
      } catch (e) {
        ElMessage.error(e.message);
      } finally {
        loggingIn.value = false;
      }
    }

    async function doLogout() {
      try { await api('/auth/logout', { method: 'POST' }); } catch { /* ignore */ }
      user.value = null;
      csrf.value = '';
      location.hash = '';
    }

    async function loadHealth() {
      try { health.value = await api('/system/health'); } catch (e) { health.value = null; }
    }

    async function loadStores() {
      storesLoading.value = true;
      try {
        const data = await api('/stores');
        stores.value = data.items || [];
        if (!stores.value.some((x) => x.id === currentStoreId.value)) {
          currentStoreId.value = stores.value[0]?.id || null;
        }
        if (currentStoreId.value) localStorage.setItem('current_store_id', String(currentStoreId.value));
      } catch (e) {
        ElMessage.error(e.message);
      } finally {
        storesLoading.value = false;
      }
    }

    function openStoreDialog() {
      Object.assign(storeForm, { store_code: '', store_name: '', client_id: '', api_key: '' });
      storeDialog.value = true;
    }

    async function saveStore() {
      storeSaving.value = true;
      try {
        await api('/stores', { method: 'POST', body: storeForm });
        ElMessage.success('店铺已创建');
        storeDialog.value = false;
        await loadStores();
      } catch (e) {
        ElMessage.error(e.message);
      } finally {
        storeSaving.value = false;
      }
    }

    async function testStore(row) {
      const loadingMsg = ElMessage({ message: '正在连接 Ozon…', duration: 0 });
      try {
        const r = await api(`/stores/${row.id}/test`, { method: 'POST' });
        if (r.ok) ElMessage.success(`${r.message}${r.roles?.length ? '：' + r.roles.join('、') : ''}`);
        else ElMessage.error(r.message || '连接失败');
        await loadStores();
      } catch (e) {
        ElMessage.error(e.message);
      } finally {
        loadingMsg.close();
      }
    }

    function go(index) { location.hash = '#' + index; }

    const uploadPlanText = computed(() => uploadPlan.value ? JSON.stringify(uploadPlan.value.payload, null, 2) : '');

    const current = computed(() => ROUTES.find((r) => r.key === route.value) || ROUTES[0]);
    const isPlaceholder = computed(() => false);

    window.addEventListener('hashchange', async () => {
      route.value = parseHash();
      await afterLogin();
    });

    onMounted(loadMe);

    return {
      user, csrf, loading, route, loginForm, loggingIn,
      stores, storesLoading, storeDialog, storeForm, storeSaving, currentStoreId,
      health, tasks, tasksLoading, taskStatusFilter, taskTypeFilter, users, userDialog, userSaving, userForm,
      products, productTotal, productLoading, productSearch, productPage, productPageSize,
      taiji, taijiSaving, taijiForm, taijiModels,
      wb, wbProducts, wbTemplates, wbSelected, wbLoading, wbBatch, wbOutputs,
      wbTemplateVersions, promptPreview, previewDialog, previewLoading,
      tplDialog, tplForm, outputs, outputsLoading,
      reviews, reviewsLoading, reviewTab, rejectDialog, rejectTarget, rejectReason,
      resultSelected, exporting, includeDiscarded, compareDialog, compareOutput,
      approveDialog, approveTarget, checklist,
      uploadOutputs, uploadSelected, uploadStrategy, uploadPlan, uploadLoading, uploadPlanText,
      logTab, logStatus, syncLogs, apiLogs, auditLogs, logsLoading,
      uploadJobs, uploadJobDetail, uploadJobDialog, batchDialog, batchDetail,
      storeAssignDialog, storeAssignTarget, storeAssignIds, allStores,
      taskDetailDialog, taskDetail, batches,
      syncing, productDetail, detailDialog, nameZhDraft,
      passwordDialog, passwordTarget, newPassword,
      current, isPlaceholder, ROUTES,
      doLogin, doLogout, loadStores, loadHealth, openStoreDialog, saveStore, testStore, go,
      loadTasks, cancelTask, retryTask, loadUsers, openUserDialog, saveUser, updateUser,
      loadProducts, syncProducts, openProduct, saveNameZh, loadTaiji, saveTaiji, refreshTaijiModels,
      loadWorkbench, searchWbProducts, onWbSelection, generateImages, createWbTemplate, loadOutputs, loadBatches,
      onTemplateChange, previewPrompts, cancelBatch,
      loadReviews, openApprove, submitApprove, openReject, submitReject, onResultSelection, exportZip,
      openCompare, toggleFavorite, toggleDiscard, onStoreChange,
      loadUploadOutputs, onUploadSelection, previewUpload, submitUpload,
      loadLogs, retryFailed, loadUploadJobs, openUploadJob, openBatchDetail,
      openStoreAssign, saveStoreAssign, openTask, jsonText,
      openPasswordDialog, resetPassword, taskStatusText, taskStatusType,
    };
  },

  template: `
  <div v-if="loading" style="height:100%;display:flex;align-items:center;justify-content:center;color:#7a8699;">
    正在加载…
  </div>

  <div v-else-if="!user" class="login-wrap">
    <div class="login-card">
      <h1 class="login-title">Ozon 智图工坊</h1>
      <p class="login-sub">OZON AI VISUAL STUDIO · 商品图像生产工作台</p>
      <el-form @submit.prevent="doLogin">
        <el-form-item>
          <el-input v-model="loginForm.username" placeholder="用户名" size="large" autocomplete="username" />
        </el-form-item>
        <el-form-item>
          <el-input v-model="loginForm.password" type="password" placeholder="密码" size="large" show-password autocomplete="current-password" @keyup.enter="doLogin" />
        </el-form-item>
        <el-button type="primary" size="large" style="width:100%" :loading="loggingIn" @click="doLogin">登 录</el-button>
      </el-form>
      <p class="muted" style="margin-top:18px;text-align:center;">本地部署 · 凭证仅在服务端加密保存</p>
    </div>
  </div>

  <el-container v-else class="layout">
    <el-aside width="212px" class="layout-aside">
      <div class="brand"><span class="brand-logo"></span><span>Ozon 智图工坊</span></div>
      <el-menu class="aside-menu" :default-active="route" @select="go">
        <el-menu-item v-for="r in ROUTES" v-show="r.key !== '/users' || user.role === 'admin'" :key="r.key" :index="r.key">{{ r.title }}</el-menu-item>
      </el-menu>
    </el-aside>

    <el-container>
      <el-header class="header-bar" height="60px">
        <div class="header-title">{{ current.title }}</div>
        <div class="header-right">
          <el-select v-model="currentStoreId" size="small" style="width:190px" @change="onStoreChange">
            <el-option v-for="s in stores" :key="s.id" :label="s.store_name" :value="s.id" />
          </el-select>
          <span class="muted">{{ user.display_name }}（{{ user.username }}）</span>
          <el-button text @click="doLogout">退出登录</el-button>
        </div>
      </el-header>

      <el-main class="page">
        <!-- 总览 -->
        <div v-if="route === '/dashboard'">
          <div class="stat-grid">
            <div class="stat"><div class="stat-label">服务状态</div><div class="stat-value">{{ health?.ok ? '正常' : '—' }}</div><div class="stat-hint">{{ health ? 'Node ' + health.node + ' · SQLite ' + health.sqlite : '健康检查不可用' }}</div></div>
            <div class="stat"><div class="stat-label">已配置店铺</div><div class="stat-value">{{ stores.length }}</div><div class="stat-hint">当前版本支持单店铺运营，架构预留多店铺</div></div>
            <div class="stat"><div class="stat-label">系统用户</div><div class="stat-value">{{ health?.users ?? '—' }}</div><div class="stat-hint">admin / operator / viewer</div></div>
            <div class="stat"><div class="stat-label">运行时长</div><div class="stat-value">{{ health ? Math.floor(health.uptime_seconds / 60) + ' 分' : '—' }}</div><div class="stat-hint">自最近一次启动</div></div>
          </div>

          <div class="page-card">
            <h3 style="margin:0 0 8px;">当前开发阶段</h3>
            <p class="muted" style="margin:0 0 14px;">Phase 1 基础工程：登录、店铺管理、SQLite、任务队列底座已就绪；商品同步与 AI 生图按 Phase 2–6 推进。</p>
            <el-steps :active="1" finish-status="success" simple>
              <el-step title="基础工程" />
              <el-step title="Ozon 商品" />
              <el-step title="太极 API" />
              <el-step title="图像工作台" />
              <el-step title="结果与审核" />
              <el-step title="图片回传" />
            </el-steps>
          </div>
        </div>

        <!-- 店铺设置 -->
        <div v-else-if="route === '/stores'">
          <div class="page-card">
            <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:14px;">
              <div>
                <h3 style="margin:0 0 4px;">Ozon 店铺</h3>
                <span class="muted">Client-Id / Api-Key 使用 AES-256-GCM 加密保存，页面不回显完整密钥。</span>
              </div>
              <div class="row-gap">
                <el-button @click="loadStores">刷新</el-button>
                <el-button type="primary" @click="openStoreDialog">新增店铺</el-button>
              </div>
            </div>

            <el-table :data="stores" v-loading="storesLoading" empty-text="还没有配置店铺，请先新增一个 Ozon 店铺">
              <el-table-column prop="store_name" label="店铺名称" min-width="160" />
              <el-table-column prop="store_code" label="代码" width="120" />
              <el-table-column prop="client_id_masked" label="Client-Id" width="150" />
              <el-table-column label="连接状态" width="130">
                <template #default="{ row }">
                  <el-tag v-if="row.last_connection_status === 'ok'" type="success" size="small">连接正常</el-tag>
                  <el-tag v-else-if="row.last_connection_status === 'failed'" type="danger" size="small">连接失败</el-tag>
                  <el-tag v-else type="info" size="small">未测试</el-tag>
                </template>
              </el-table-column>
              <el-table-column prop="last_connection_message" label="最近结果" min-width="200" show-overflow-tooltip />
              <el-table-column label="操作" width="120" fixed="right">
                <template #default="{ row }">
                  <el-button link type="primary" @click="testStore(row)">测试连接</el-button>
                </template>
              </el-table-column>
            </el-table>
          </div>


          <div class="page-card" style="margin-top:16px;">
            <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:14px;">
              <div>
                <h3 style="margin:0 0 4px;">太极图像 API</h3>
                <span class="muted">Bearer 鉴权；Key 加密保存，仅服务端调用。模型列表以令牌分组权限为准。</span>
              </div>
              <el-tag v-if="taiji?.configured" type="success" size="small">已配置</el-tag>
              <el-tag v-else type="info" size="small">未配置</el-tag>
            </div>
            <el-form label-width="110px" style="max-width:620px;">
              <el-form-item label="Base URL">
                <el-input v-model="taijiForm.base_url" placeholder="https://api.aiyung.cn" />
              </el-form-item>
              <el-form-item label="API Key">
                <el-input v-model="taijiForm.api_key" type="password" show-password
                  :placeholder="taiji?.configured ? '已配置（' + taiji.api_key_masked + '），留空不修改' : '填写太极 API Key'" />
              </el-form-item>
              <el-form-item label="启用">
                <el-switch v-model="taijiForm.is_enabled" />
              </el-form-item>
              <el-form-item>
                <el-button type="primary" :loading="taijiSaving" @click="saveTaiji">保存配置</el-button>
                <el-button @click="refreshTaijiModels">刷新模型列表</el-button>
              </el-form-item>
            </el-form>
            <div v-if="taiji?.last_checked_at" class="muted" style="margin-bottom:8px;">
              最近检查：{{ taiji.last_checked_at }} · {{ taiji.last_check_status }} · {{ taiji.last_check_message }}
            </div>
            <div v-if="taijiModels.length">
              <div class="muted" style="margin-bottom:6px;">可用模型（{{ taijiModels.length }}）</div>
              <el-tag v-for="m in taijiModels" :key="m.model_id" size="small" style="margin:0 6px 6px 0;">{{ m.model_id }}</el-tag>
            </div>
          </div>

          <el-dialog v-model="storeDialog" title="新增 Ozon 店铺" width="480px">
            <el-form label-width="96px">
              <el-form-item label="店铺名称"><el-input v-model="storeForm.store_name" placeholder="例如 Panda Mir Choice Ultra" /></el-form-item>
              <el-form-item label="店铺代码"><el-input v-model="storeForm.store_code" placeholder="小写字母/数字，例如 main" /></el-form-item>
              <el-form-item label="Client-Id"><el-input v-model="storeForm.client_id" placeholder="Ozon Seller Client-Id" /></el-form-item>
              <el-form-item label="Api-Key"><el-input v-model="storeForm.api_key" type="password" show-password placeholder="Ozon Seller Api-Key" /></el-form-item>
            </el-form>
            <template #footer>
              <el-button @click="storeDialog = false">取消</el-button>
              <el-button type="primary" :loading="storeSaving" @click="saveStore">保存</el-button>
            </template>
          </el-dialog>
        </div>




        <!-- 图片工作台 -->
        <div v-else-if="route === '/workbench'">
          <el-row :gutter="16">
            <el-col :span="10">
              <div class="page-card">
                <h3 style="margin:0 0 10px;">1. 选择商品</h3>
                <div class="row-gap" style="margin-bottom:12px;">
                  <el-input v-model="wb.search" placeholder="Offer ID / SKU / 名称" clearable @keyup.enter="searchWbProducts" />
                  <el-button @click="searchWbProducts">搜索</el-button>
                </div>
                <el-table :data="wbProducts" height="420" @selection-change="onWbSelection" empty-text="先同步商品">
                  <el-table-column type="selection" width="46" />
                  <el-table-column prop="offer_id" label="Offer ID" width="150" show-overflow-tooltip />
                  <el-table-column prop="name_ru" label="名称" min-width="180" show-overflow-tooltip />
                </el-table>
                <div class="muted mt-16">已选 {{ wbSelected.length }} 个商品；批量时每个商品独立构建事实与子任务。</div>
              </div>
            </el-col>
            <el-col :span="14">
              <div class="page-card">
                <h3 style="margin:0 0 12px;">2. 生成设置</h3>
                <el-form label-width="100px">
                  <el-form-item label="图片类型">
                    <el-select v-model="wb.imageType" style="width:100%">
                      <el-option label="主图优化" value="main_image" />
                      <el-option label="场景图" value="scene" />
                      <el-option label="卖点图" value="selling_point" />
                    </el-select>
                  </el-form-item>
                  <el-form-item label="模型">
                    <el-input v-model="wb.model" placeholder="太极模型 ID（如 gpt-image-2.5）" />
                  </el-form-item>
                  <el-form-item label="提示词模板">
                    <div style="display:flex;gap:8px;width:100%;">
                      <el-select v-model="wb.templateId" clearable placeholder="可选：使用模板" style="flex:1" @change="onTemplateChange">
                        <el-option v-for="t in wbTemplates" :key="t.id" :label="t.name + '（v' + t.latest_version + '）'" :value="t.id" />
                      </el-select>
                      <el-select v-if="wbTemplateVersions.length" v-model="wb.templateVersionId" style="width:110px">
                        <el-option v-for="v in wbTemplateVersions" :key="v.id" :label="'v' + v.version_no" :value="v.id" />
                      </el-select>
                      <el-button @click="tplDialog = true">新建模板</el-button>
                    </div>
                  </el-form-item>
                  <el-form-item label="运营话术">
                    <el-input v-model="wb.operatorPrompt" type="textarea" :rows="3" placeholder="例如：白底、突出材质细节、右上角留白" />
                  </el-form-item>
                  <el-form-item label="Mock 模式">
                    <el-switch v-model="wb.mock" />
                    <span class="muted" style="margin-left:10px;">不调用真实太极 API，仅验证流程（开发/测试用）</span>
                  </el-form-item>
                  <el-form-item>
                    <el-button :loading="previewLoading" @click="previewPrompts">预览提示词</el-button>
                    <el-button type="primary" :loading="wbLoading" @click="generateImages">开始生成（{{ wbSelected.length }} 个商品）</el-button>
                  </el-form-item>
                </el-form>

                <div v-if="wbBatch" style="margin-top:10px;">
                  <el-alert :title="'批次 #' + wbBatch.id + ' · ' + wbBatch.status" :type="wbBatch.status === 'succeeded' ? 'success' : 'warning'" :closable="false" />
                  <el-button v-if="wbBatch.status === 'failed' || wbBatch.status === 'partially_succeeded'"
                    size="small" type="warning" style="margin-top:8px;" @click="retryFailed">重试失败子任务</el-button>
                  <el-button v-if="['queued','running','cancel_requested'].includes(wbBatch.status)"
                    size="small" type="danger" style="margin-top:8px;" @click="cancelBatch">取消批次</el-button>
                  <el-button size="small" style="margin-top:8px;" @click="openBatchDetail">查看批次详情</el-button>
                </div>
                <div v-if="wbOutputs.length" style="display:flex;flex-wrap:wrap;gap:12px;margin-top:14px;">
                  <el-image v-for="o in wbOutputs" :key="o.id" :src="o.url" fit="cover"
                    style="width:150px;height:150px;border-radius:10px;border:1px solid #eee;"
                    :preview-src-list="wbOutputs.map(x => x.url)" preview-teleported />
                </div>
              </div>
            </el-col>
          </el-row>

          <div class="page-card" style="margin-top:16px;">
            <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px;">
              <h3 style="margin:0;">批次历史</h3>
              <el-button size="small" @click="loadBatches">刷新</el-button>
            </div>
            <el-table :data="batches" size="small" empty-text="暂无生成批次">
              <el-table-column prop="id" label="#" width="70" />
              <el-table-column prop="image_type" label="类型" width="120" />
              <el-table-column prop="model_id" label="模型" width="150" show-overflow-tooltip />
              <el-table-column prop="status" label="状态" width="150" />
              <el-table-column prop="success_count" label="成功" width="70" />
              <el-table-column prop="failed_count" label="失败" width="70" />
              <el-table-column prop="output_count" label="输出" width="70" />
              <el-table-column prop="created_at" label="创建时间" width="180" />
              <el-table-column label="操作" width="90" fixed="right">
                <template #default="{ row }">
                  <el-button link type="primary" @click="openBatchDetail(row.id)">详情</el-button>
                </template>
              </el-table-column>
            </el-table>
          </div>

          <el-dialog v-model="tplDialog" title="新建提示词模板" width="620px">
            <el-form label-width="90px">
              <el-form-item label="模板名称"><el-input v-model="tplForm.name" /></el-form-item>
              <el-form-item label="图片类型">
                <el-select v-model="tplForm.image_type" style="width:100%">
                  <el-option label="主图优化" value="main_image" />
                  <el-option label="场景图" value="scene" />
                  <el-option label="卖点图" value="selling_point" />
                </el-select>
              </el-form-item>
              <el-form-item label="模板正文">
                <el-input v-model="tplForm.text" type="textarea" :rows="8" />
              </el-form-item>
              <div class="muted">可用变量：product_name_ru、product_name_zh、product_description、product_attributes、image_type、operator_prompt、product_offer_id、product_sku</div>
            </el-form>
            <template #footer>
              <el-button @click="tplDialog = false">取消</el-button>
              <el-button type="primary" @click="createWbTemplate">创建</el-button>
            </template>
          </el-dialog>
        </div>



        <!-- 回传中心 -->
        <div v-else-if="route === '/uploads'">
          <div class="page-card">
            <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:14px;">
              <div>
                <h3 style="margin:0 0 4px;">Ozon 图片回传</h3>
                <span class="muted">仅审核通过的图片可回传；Ozon V2 为完整图片集替换，必须先预览差异再二次确认。</span>
              </div>
              <el-button @click="loadUploadOutputs">刷新</el-button>
            </div>

            <div class="row-gap" style="margin-bottom:12px;">
              <span class="muted">回传策略：</span>
              <el-radio-group v-model="uploadStrategy" size="small">
                <el-radio-button label="replace_main">替换主图（旧主图保留到画廊）</el-radio-button>
                <el-radio-button label="append">追加到画廊</el-radio-button>
                <el-radio-button label="replace_all">全部替换（谨慎）</el-radio-button>
              </el-radio-group>
              <el-button type="primary" :loading="uploadLoading" @click="previewUpload">生成差异预览</el-button>
            </div>

            <el-table :data="uploadOutputs" @selection-change="onUploadSelection" empty-text="暂无审核通过的图片">
              <el-table-column type="selection" width="46" />
              <el-table-column label="图片" width="100">
                <template #default="{ row }">
                  <el-image v-if="row.url" :src="row.url" fit="cover" style="width:72px;height:72px;border-radius:8px;"
                    :preview-src-list="[row.url]" preview-teleported />
                </template>
              </el-table-column>
              <el-table-column prop="offer_id" label="Offer ID" width="180" />
              <el-table-column prop="name_ru" label="商品名称" min-width="260" show-overflow-tooltip />
              <el-table-column prop="review_status" label="审核" width="100" />
            </el-table>
          </div>

          <div v-if="uploadPlan" class="page-card" style="margin-top:16px;">
            <h3 style="margin:0 0 10px;">差异预览（Job #{{ uploadPlan.job_id }}）</h3>
            <el-alert type="warning" :closable="false" style="margin-bottom:12px;"
              :title="uploadPlan.public_url_ready ? '已配置公网图片地址，可提交真实回传（需管理员授权）' : '未配置 PUBLIC_BASE_URL：当前仅生成预览，Ozon 无法拉取本地图片'" />
            <el-descriptions :column="3" border size="small">
              <el-descriptions-item label="主图变化">{{ uploadPlan.diff.primary_changed ? '是' : '否' }}</el-descriptions-item>
              <el-descriptions-item label="图片数（前→后）">{{ uploadPlan.diff.count_before }} → {{ uploadPlan.diff.count_after }}</el-descriptions-item>
              <el-descriptions-item label="新增 / 删除">{{ uploadPlan.diff.added.length }} / {{ uploadPlan.diff.removed.length }}</el-descriptions-item>
            </el-descriptions>

            <div style="margin-top:14px;">
              <div class="muted" style="margin-bottom:6px;">目标图片集（{{ uploadPlan.diff.count_after }} 张）</div>
              <div style="display:flex;flex-wrap:wrap;gap:10px;">
                <el-image v-for="(u, i) in uploadPlan.diff.kept.concat(uploadPlan.diff.added)" :key="i" :src="u" fit="cover"
                  style="width:96px;height:96px;border-radius:8px;border:1px solid #eee;"
                  :preview-src-list="uploadPlan.diff.kept.concat(uploadPlan.diff.added)" preview-teleported />
              </div>
            </div>

            <div style="margin-top:14px;">
              <div class="muted" style="margin-bottom:6px;">Ozon V2 请求预览</div>
              <pre style="background:#f7f9fc;border-radius:8px;padding:10px;font-size:12px;max-height:220px;overflow:auto;">{{ uploadPlanText }}</pre>
            </div>

            <el-button type="danger" style="margin-top:12px;" @click="submitUpload">确认并提交真实回传</el-button>
            <span class="muted" style="margin-left:10px;">真实写入需设置 OZON_ALLOW_IMAGE_WRITE=1，且仅管理员可执行。</span>
          </div>

          <div class="page-card" style="margin-top:16px;">
            <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:12px;">
              <div>
                <h3 style="margin:0 0 4px;">回传历史</h3>
                <span class="muted">每次预览/提交都会记录在这里，可查看逐商品任务 ID 与回读核验结果。</span>
              </div>
              <el-button @click="loadUploadJobs">刷新</el-button>
            </div>
            <el-table :data="uploadJobs" empty-text="暂无回传记录">
              <el-table-column prop="id" label="#" width="70" />
              <el-table-column prop="strategy" label="策略" width="140" />
              <el-table-column label="模式" width="90">
                <template #default="{ row }">
                  <el-tag size="small" :type="row.dry_run ? 'info' : 'warning'">{{ row.dry_run ? '预览' : '真实' }}</el-tag>
                </template>
              </el-table-column>
              <el-table-column prop="status" label="状态" width="160" />
              <el-table-column label="核验" width="100">
                <template #default="{ row }">{{ row.verified_count }} / {{ row.item_count }}</template>
              </el-table-column>
              <el-table-column prop="created_at" label="创建时间" width="180" />
              <el-table-column label="操作" width="90" fixed="right">
                <template #default="{ row }">
                  <el-button link type="primary" @click="openUploadJob(row)">详情</el-button>
                </template>
              </el-table-column>
            </el-table>
          </div>
        </div>

        <!-- 审核中心 -->
        <div v-else-if="route === '/reviews'">
          <div class="page-card">
            <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:14px;">
              <div>
                <h3 style="margin:0 0 4px;">审核中心</h3>
                <span class="muted">逐张审核生成结果；驳回必须填写理由，审核记录不可覆盖。</span>
              </div>
              <div class="row-gap">
                <el-radio-group v-model="reviewTab" size="small" @change="loadReviews">
                  <el-radio-button label="pending">待审核</el-radio-button>
                  <el-radio-button label="approved">已通过</el-radio-button>
                  <el-radio-button label="rejected">已驳回</el-radio-button>
                </el-radio-group>
                <el-button @click="loadReviews">刷新</el-button>
              </div>
            </div>
            <el-table :data="reviews" v-loading="reviewsLoading" empty-text="暂无记录">
              <el-table-column label="图片" width="110">
                <template #default="{ row }">
                  <el-image v-if="row.url" :src="row.url" fit="cover" style="width:80px;height:80px;border-radius:8px;"
                    :preview-src-list="[row.url]" preview-teleported />
                </template>
              </el-table-column>
              <el-table-column prop="offer_id" label="Offer ID" width="170" show-overflow-tooltip />
              <el-table-column prop="name_ru" label="商品名称" min-width="240" show-overflow-tooltip />
              <el-table-column prop="model" label="模型" width="140" show-overflow-tooltip />
              <el-table-column prop="review_status" label="状态" width="100" />
              <el-table-column prop="created_at" label="生成时间" width="180" />
              <el-table-column label="操作" width="170" fixed="right">
                <template #default="{ row }">
                  <template v-if="row.review_status === 'pending'">
                    <el-button link type="success" @click="openApprove(row)">通过</el-button>
                    <el-button link type="danger" @click="openReject(row)">驳回</el-button>
                  </template>
                  <span v-else class="muted">—</span>
                </template>
              </el-table-column>
            </el-table>
          </div>

          <el-dialog v-model="rejectDialog" title="驳回图片" width="500px">
            <p class="muted" style="margin-top:0;">Offer ID：{{ rejectTarget?.offer_id }}</p>
            <div style="margin-bottom:10px;">
              <el-checkbox v-model="checklist.subject">主体真实</el-checkbox>
              <el-checkbox v-model="checklist.ratio">比例结构</el-checkbox>
              <el-checkbox v-model="checklist.color">颜色材质</el-checkbox>
              <el-checkbox v-model="checklist.text">文字准确</el-checkbox>
              <el-checkbox v-model="checklist.selling">卖点可证</el-checkbox>
            </div>
            <el-input v-model="rejectReason" type="textarea" :rows="3" placeholder="请填写驳回理由，例如：主体比例失真 / 颜色偏差 / 出现未证实卖点" />
            <template #footer>
              <el-button @click="rejectDialog = false">取消</el-button>
              <el-button type="danger" @click="submitReject">确认驳回</el-button>
            </template>
          </el-dialog>

          <el-dialog v-model="approveDialog" title="审核通过" width="500px">
            <p class="muted" style="margin-top:0;">Offer ID：{{ approveTarget?.offer_id }}，请逐项确认：</p>
            <div>
              <el-checkbox v-model="checklist.subject">主体真实</el-checkbox>
              <el-checkbox v-model="checklist.ratio">比例结构</el-checkbox>
              <el-checkbox v-model="checklist.color">颜色材质</el-checkbox>
              <el-checkbox v-model="checklist.text">文字准确</el-checkbox>
              <el-checkbox v-model="checklist.selling">卖点可证</el-checkbox>
            </div>
            <template #footer>
              <el-button @click="approveDialog = false">取消</el-button>
              <el-button type="success" @click="submitApprove">确认通过</el-button>
            </template>
          </el-dialog>


        </div>

        <!-- 生成结果库 -->
        <div v-else-if="route === '/results'">
          <div class="page-card">
            <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:14px;">
              <div>
                <h3 style="margin:0 0 4px;">生成结果库</h3>
                <span class="muted">勾选后可批量导出 ZIP；单张可下载原图。点击图片放大预览。</span>
              </div>
              <div class="row-gap">
                <el-switch v-model="includeDiscarded" active-text="显示已废弃" @change="loadOutputs" />
                <el-button type="primary" :loading="exporting" :disabled="!resultSelected.length" @click="exportZip">
                  批量下载 ZIP（{{ resultSelected.length }}）
                </el-button>
                <el-button @click="loadOutputs">刷新</el-button>
              </div>
            </div>
            <el-table :data="outputs" v-loading="outputsLoading" @selection-change="onResultSelection" empty-text="还没有生成结果">
              <el-table-column type="selection" width="46" />
              <el-table-column label="图片" width="110">
                <template #default="{ row }">
                  <el-image v-if="row.url" :src="row.url" fit="cover" style="width:80px;height:80px;border-radius:8px;"
                    :preview-src-list="outputs.map(x => x.url).filter(Boolean)" preview-teleported />
                </template>
              </el-table-column>
              <el-table-column prop="offer_id" label="Offer ID" width="170" show-overflow-tooltip />
              <el-table-column prop="name_ru" label="商品名称" min-width="260" show-overflow-tooltip />
              <el-table-column prop="review_status" label="审核" width="100" />
              <el-table-column prop="upload_status" label="回传" width="90" />
              <el-table-column prop="created_at" label="生成时间" width="180" />
              <el-table-column label="操作" width="230">
                <template #default="{ row }">
                  <el-button link type="primary" @click="openCompare(row)">对比</el-button>
                  <a :href="'/api/v1/outputs/' + row.id + '/download'" style="color:#2f5597;font-size:13px;margin:0 8px;">下载</a>
                  <el-button link :type="row.is_favorite ? 'warning' : 'info'" @click="toggleFavorite(row)">{{ row.is_favorite ? '已收藏' : '收藏' }}</el-button>
                  <el-button link type="danger" @click="toggleDiscard(row)">{{ row.is_discarded ? '恢复' : '废弃' }}</el-button>
                </template>
              </el-table-column>
            </el-table>
          </div>
        </div>

        <!-- 商品管理 -->
        <div v-else-if="route === '/products'">
          <div class="page-card">
            <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:14px;gap:12px;flex-wrap:wrap;">
              <div>
                <h3 style="margin:0 0 4px;">商品管理</h3>
                <span class="muted">数据来自本地 SQLite；点击“同步商品”创建后台任务，从 Ozon 拉取商品并覆盖更新。</span>
              </div>
              <div class="row-gap">
                <el-input v-model="productSearch" placeholder="Offer ID / SKU / 俄文名称" clearable style="width:240px" @keyup.enter="productPage = 1; loadProducts()" />
                <el-button @click="productPage = 1; loadProducts()">搜索</el-button>
                <el-button type="primary" :loading="syncing" @click="syncProducts">同步商品</el-button>
              </div>
            </div>

            <el-table :data="products" v-loading="productLoading" empty-text="本地暂无商品，请先点击“同步商品”">
              <el-table-column label="图片" width="76">
                <template #default="{ row }">
                  <el-image v-if="row.image" :src="row.image" fit="cover" style="width:48px;height:48px;border-radius:6px;" :preview-src-list="[row.image]" preview-teleported />
                  <span v-else class="muted">—</span>
                </template>
              </el-table-column>
              <el-table-column prop="offer_id" label="Offer ID" width="170" show-overflow-tooltip />
              <el-table-column prop="sku" label="SKU" width="120" />
              <el-table-column label="商品名称" min-width="280" show-overflow-tooltip>
                <template #default="{ row }">
                  <span v-if="row.name_zh">{{ row.name_zh }}<span class="muted"> · {{ row.name_ru }}</span></span>
                  <span v-else>{{ row.name_ru }}</span>
                </template>
              </el-table-column>
              <el-table-column label="状态" width="110">
                <template #default="{ row }"><el-tag size="small" type="success">{{ row.status || '—' }}</el-tag></template>
              </el-table-column>
              <el-table-column label="后台价格" width="120">
                <template #default="{ row }">{{ row.price ? row.price + ' ' + (row.currency || '') : '—' }}</template>
              </el-table-column>
              <el-table-column prop="created_at" label="创建时间" width="170">
                <template #default="{ row }">{{ (row.created_at || '').slice(0, 10) || '—' }}</template>
              </el-table-column>
              <el-table-column label="操作" width="90" fixed="right">
                <template #default="{ row }"><el-button link type="primary" @click="openProduct(row)">详情</el-button></template>
              </el-table-column>
            </el-table>

            <div style="display:flex;justify-content:flex-end;margin-top:14px;">
              <el-pagination
                v-model:current-page="productPage"
                v-model:page-size="productPageSize"
                :total="productTotal"
                :page-sizes="[20, 50, 100]"
                layout="total, sizes, prev, pager, next"
                @current-change="loadProducts"
                @size-change="productPage = 1; loadProducts()" />
            </div>
          </div>

          <el-dialog v-model="detailDialog" title="商品详情" width="760px">
            <template v-if="productDetail">
              <el-descriptions :column="2" border size="small">
                <el-descriptions-item label="Offer ID">{{ productDetail.offer_id }}</el-descriptions-item>
                <el-descriptions-item label="SKU">{{ productDetail.sku }}</el-descriptions-item>
                <el-descriptions-item label="商品名称" :span="2">{{ productDetail.name_ru }}</el-descriptions-item>
                <el-descriptions-item label="中文名" :span="2">
                  <div style="display:flex;gap:8px;align-items:center;">
                    <el-input v-model="nameZhDraft" placeholder="运营维护的中文名称" style="max-width:320px;" />
                    <el-button size="small" type="primary" @click="saveNameZh">保存</el-button>
                  </div>
                </el-descriptions-item>
                <el-descriptions-item label="状态">{{ productDetail.status }}</el-descriptions-item>
                <el-descriptions-item label="后台价格">{{ productDetail.price }} {{ productDetail.currency }}</el-descriptions-item>
                <el-descriptions-item label="创建时间">{{ productDetail.created_at }}</el-descriptions-item>
                <el-descriptions-item label="内容评级">{{ productDetail.rating?.value ?? '—' }}</el-descriptions-item>
                <el-descriptions-item label="库存" :span="2">
                  <span v-if="productDetail.stock?.length">
                    <el-tag v-for="s in productDetail.stock" :key="s.warehouse" size="small" style="margin-right:6px;">
                      {{ s.warehouse }}：{{ s.free ?? s.present }}（预留 {{ s.reserved }}）
                    </el-tag>
                  </span>
                  <span v-else class="muted">暂无库存数据</span>
                </el-descriptions-item>
              </el-descriptions>

              <div style="margin-top:14px;" v-if="productDetail.description">
                <div class="muted" style="margin-bottom:6px;">商品简介</div>
                <div style="background:#f7f9fc;border-radius:8px;padding:10px;font-size:13px;white-space:pre-wrap;max-height:140px;overflow:auto;">
                  {{ productDetail.description.full || productDetail.description.short }}
                </div>
              </div>

              <div style="margin-top:14px;" v-if="productDetail.attributes?.length">
                <div class="muted" style="margin-bottom:6px;">属性与规格（{{ productDetail.attributes.length }} 项）</div>
                <el-table :data="productDetail.attributes.slice(0, 30)" size="small" max-height="220">
                  <el-table-column prop="name" label="属性" width="200" />
                  <el-table-column prop="value" label="值" />
                </el-table>
              </div>
              <div style="margin-top:14px;">
                <div class="muted" style="margin-bottom:8px;">商品图片（{{ (productDetail.images || []).length }} 张）</div>
                <div style="display:flex;flex-wrap:wrap;gap:10px;">
                  <el-image v-for="(img, idx) in productDetail.images" :key="idx" :src="img" fit="cover"
                    style="width:112px;height:112px;border-radius:8px;" :preview-src-list="productDetail.images" :initial-index="idx" preview-teleported />
                </div>
              </div>
            </template>
          </el-dialog>
        </div>

        <!-- 任务中心 -->
        <div v-else-if="route === '/tasks'">
          <div class="page-card">
            <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:14px;">
              <div>
                <h3 style="margin:0 0 4px;">任务中心</h3>
                <span class="muted">商品同步、生图、回传等后台任务统一在此查看；失败任务可重试，排队任务可取消。</span>
              </div>
              <div class="row-gap">
                <el-select v-model="taskStatusFilter" placeholder="全部状态" clearable style="width:130px" @change="loadTasks">
                  <el-option label="排队中" value="queued" />
                  <el-option label="执行中" value="running" />
                  <el-option label="成功" value="succeeded" />
                  <el-option label="失败" value="failed" />
                  <el-option label="重试中" value="retry_wait" />
                  <el-option label="已取消" value="cancelled" />
                </el-select>
                <el-input v-model="taskTypeFilter" placeholder="任务类型" clearable style="width:170px" @keyup.enter="loadTasks" />
                <el-button @click="loadTasks">刷新</el-button>
              </div>
            </div>
            <el-table :data="tasks" v-loading="tasksLoading" empty-text="暂无任务">
              <el-table-column prop="id" label="#" width="70" />
              <el-table-column prop="type" label="任务类型" min-width="150" />
              <el-table-column label="状态" width="110">
                <template #default="{ row }"><el-tag :type="taskStatusType(row.status)" size="small">{{ taskStatusText(row.status) }}</el-tag></template>
              </el-table-column>
              <el-table-column prop="attempt_count" label="尝试" width="70" />
              <el-table-column prop="created_at" label="创建时间" width="180" />
              <el-table-column label="最近错误" min-width="220" show-overflow-tooltip>
                <template #default="{ row }">{{ row.last_error?.message || '—' }}</template>
              </el-table-column>
              <el-table-column label="操作" width="200" fixed="right">
                <template #default="{ row }">
                  <el-button link type="primary" @click="openTask(row)">详情</el-button>
                  <el-button v-if="['queued','retry_wait','running'].includes(row.status)" link type="warning" @click="cancelTask(row)">取消</el-button>
                  <el-button v-if="['failed','cancelled','outcome_unknown'].includes(row.status)" link type="primary" @click="retryTask(row)">重试</el-button>
                </template>
              </el-table-column>
            </el-table>
          </div>
        </div>

        <!-- 用户管理 -->
        <div v-else-if="route === '/users'">
          <div class="page-card">
            <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:14px;">
              <div>
                <h3 style="margin:0 0 4px;">用户与权限</h3>
                <span class="muted">admin：全部权限；operator：运营操作；viewer：只读。</span>
              </div>
              <div class="row-gap">
                <el-button @click="loadUsers">刷新</el-button>
                <el-button type="primary" @click="openUserDialog">新增用户</el-button>
              </div>
            </div>
            <el-table :data="users" empty-text="暂无用户">
              <el-table-column prop="username" label="用户名" width="140" />
              <el-table-column prop="display_name" label="显示名" width="140" />
              <el-table-column label="角色" width="150">
                <template #default="{ row }">
                  <el-select v-model="row.role" size="small" :disabled="row.id === user.id" @change="updateUser(row, { role: row.role })">
                    <el-option label="管理员" value="admin" />
                    <el-option label="运营人员" value="operator" />
                    <el-option label="只读人员" value="viewer" />
                  </el-select>
                </template>
              </el-table-column>
              <el-table-column label="启用" width="90">
                <template #default="{ row }">
                  <el-switch v-model="row.is_active" :disabled="row.id === user.id" @change="updateUser(row, { is_active: $event })" />
                </template>
              </el-table-column>
              <el-table-column prop="created_at" label="创建时间" width="180" />
              <el-table-column label="操作" width="190" fixed="right">
                <template #default="{ row }">
                  <el-button link type="primary" @click="openStoreAssign(row)">店铺</el-button>
                  <el-button link type="primary" @click="openPasswordDialog(row)">重置密码</el-button>
                </template>
              </el-table-column>
            </el-table>
          </div>

          <el-dialog v-model="userDialog" title="新增用户" width="460px">
            <el-form label-width="90px">
              <el-form-item label="用户名"><el-input v-model="userForm.username" placeholder="3-32 位字母/数字" /></el-form-item>
              <el-form-item label="显示名"><el-input v-model="userForm.display_name" /></el-form-item>
              <el-form-item label="初始密码"><el-input v-model="userForm.password" type="password" show-password placeholder="至少 8 位" /></el-form-item>
              <el-form-item label="角色">
                <el-select v-model="userForm.role" style="width:100%">
                  <el-option label="运营人员" value="operator" />
                  <el-option label="管理员" value="admin" />
                  <el-option label="只读人员" value="viewer" />
                </el-select>
              </el-form-item>
            </el-form>
            <template #footer>
              <el-button @click="userDialog = false">取消</el-button>
              <el-button type="primary" :loading="userSaving" @click="saveUser">创建</el-button>
            </template>
          </el-dialog>

          <el-dialog v-model="passwordDialog" title="重置密码" width="420px">
            <p class="muted" style="margin-top:0;">用户：{{ passwordTarget?.username }}，重置后该用户所有会话立即失效。</p>
            <el-input v-model="newPassword" type="password" show-password placeholder="新密码，至少 8 位" />
            <template #footer>
              <el-button @click="passwordDialog = false">取消</el-button>
              <el-button type="primary" @click="resetPassword">确认重置</el-button>
            </template>
          </el-dialog>
        </div>


        <!-- 同步 / API / 审计日志 -->
        <div v-else-if="route === '/logs'">
          <div class="page-card">
            <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:12px;">
              <div>
                <h3 style="margin:0 0 4px;">日志</h3>
                <span class="muted">同步任务、外部 API 调用与操作审计；API Key 等敏感字段已脱敏。</span>
              </div>
              <div class="row-gap">
                <el-select v-if="logTab === 'sync'" v-model="logStatus" placeholder="全部状态" clearable style="width:130px" @change="loadLogs">
                  <el-option label="成功" value="succeeded" />
                  <el-option label="失败" value="failed" />
                  <el-option label="进行中" value="running" />
                </el-select>
                <el-button @click="loadLogs">刷新</el-button>
              </div>
            </div>

            <el-tabs v-model="logTab" @tab-change="loadLogs">
              <el-tab-pane label="同步日志" name="sync">
                <el-table :data="syncLogs" v-loading="logsLoading" empty-text="暂无同步记录">
                  <el-table-column prop="id" label="#" width="70" />
                  <el-table-column prop="sync_type" label="类型" width="100" />
                  <el-table-column prop="status" label="状态" width="110" />
                  <el-table-column prop="total_count" label="总数" width="80" />
                  <el-table-column prop="success_count" label="成功" width="80" />
                  <el-table-column prop="failed_count" label="失败" width="80" />
                  <el-table-column prop="started_at" label="开始" width="180" />
                  <el-table-column prop="finished_at" label="结束" width="180" />
                  <el-table-column prop="error_summary" label="错误" min-width="200" show-overflow-tooltip />
                </el-table>
              </el-tab-pane>
              <el-tab-pane label="API 调用" name="api">
                <el-table :data="apiLogs" v-loading="logsLoading" empty-text="暂无 API 调用">
                  <el-table-column prop="id" label="#" width="70" />
                  <el-table-column prop="provider" label="供应商" width="90" />
                  <el-table-column prop="endpoint" label="接口" min-width="220" show-overflow-tooltip />
                  <el-table-column prop="model" label="模型" width="160" show-overflow-tooltip />
                  <el-table-column prop="status_code" label="HTTP" width="70" />
                  <el-table-column prop="duration_ms" label="耗时(ms)" width="90" />
                  <el-table-column prop="outcome" label="结果" width="130" />
                  <el-table-column prop="error_message" label="错误" min-width="200" show-overflow-tooltip />
                  <el-table-column prop="created_at" label="时间" width="180" />
                </el-table>
              </el-tab-pane>
              <el-tab-pane label="操作审计" name="audit">
                <el-table :data="auditLogs" v-loading="logsLoading" empty-text="暂无审计记录">
                  <el-table-column prop="id" label="#" width="70" />
                  <el-table-column prop="username" label="操作人" width="120" />
                  <el-table-column prop="action" label="动作" width="190" />
                  <el-table-column prop="entity_type" label="对象" width="150" />
                  <el-table-column prop="entity_id" label="对象 ID" width="100" />
                  <el-table-column prop="created_at" label="时间" width="180" />
                </el-table>
              </el-tab-pane>
            </el-tabs>
          </div>
        </div>

        <!-- 占位页 -->
        <div v-else class="page-card">
          <el-empty :description="current.title + ' 将在后续阶段接入'">
            <p class="muted" style="max-width:520px;text-align:center;">
              当前为 Phase 1 基础工程。商品同步（Phase 2）、太极 API（Phase 3）、图像工作台（Phase 4）、结果与审核（Phase 5）、图片回传（Phase 6）将按计划逐步开放。
            </p>
          </el-empty>
        </div>
      </el-main>
    </el-container>
  </el-container>

  <el-dialog v-model="compareDialog" title="原图对比" width="820px">
    <div v-if="compareOutput" style="display:flex;gap:16px;">
      <div style="flex:1;">
        <div class="muted" style="margin-bottom:6px;">Ozon 原图</div>
        <el-image v-if="compareOutput.original_image" :src="compareOutput.original_image" fit="contain"
          style="width:100%;height:360px;background:#f5f7fb;border-radius:8px;"
          :preview-src-list="[compareOutput.original_image]" preview-teleported />
        <el-empty v-else description="无原图" :image-size="80" />
      </div>
      <div style="flex:1;">
        <div class="muted" style="margin-bottom:6px;">生成结果</div>
        <el-image v-if="compareOutput.url" :src="compareOutput.url" fit="contain"
          style="width:100%;height:360px;background:#f5f7fb;border-radius:8px;"
          :preview-src-list="[compareOutput.url]" preview-teleported />
      </div>
    </div>
    <div v-if="compareOutput" class="muted" style="margin-top:10px;">提示词快照：{{ compareOutput.prompt }}</div>
  </el-dialog>

  <el-dialog v-model="uploadJobDialog" title="回传任务详情" width="860px">
    <template v-if="uploadJobDetail">
      <el-descriptions :column="3" border size="small">
        <el-descriptions-item label="任务">#{{ uploadJobDetail.job.id }}</el-descriptions-item>
        <el-descriptions-item label="状态">{{ uploadJobDetail.job.status }}</el-descriptions-item>
        <el-descriptions-item label="模式">{{ uploadJobDetail.job.dry_run ? '预览' : '真实' }}</el-descriptions-item>
      </el-descriptions>
      <el-table :data="uploadJobDetail.items" size="small" style="margin-top:12px;">
        <el-table-column prop="offer_id" label="Offer ID" width="180" />
        <el-table-column prop="status" label="状态" width="160" />
        <el-table-column prop="task_id" label="Ozon task_id" width="120" />
        <el-table-column label="回读核验" min-width="220">
          <template #default="{ row }">
            <span v-if="row.verification">数量 {{ row.verification.count_before }} → {{ row.verification.count_after }} · {{ row.verification.matches_target ? '一致' : '不一致' }}</span>
            <span v-else class="muted">—</span>
          </template>
        </el-table-column>
        <el-table-column prop="error" label="错误" min-width="180" show-overflow-tooltip />
      </el-table>
    </template>
  </el-dialog>

  <el-dialog v-model="batchDialog" title="批次详情" width="860px">
    <template v-if="batchDetail">
      <el-descriptions :column="4" border size="small">
        <el-descriptions-item label="批次">#{{ batchDetail.batch.id }}</el-descriptions-item>
        <el-descriptions-item label="状态">{{ batchDetail.batch.status }}</el-descriptions-item>
        <el-descriptions-item label="成功/失败">{{ batchDetail.batch.success_count }} / {{ batchDetail.batch.failed_count }}</el-descriptions-item>
        <el-descriptions-item label="模型">{{ batchDetail.batch.model_id }}</el-descriptions-item>
      </el-descriptions>
      <div style="margin-top:12px;" class="muted">子任务</div>
      <el-table :data="batchDetail.tasks" size="small" max-height="220">
        <el-table-column prop="id" label="#" width="60" />
        <el-table-column prop="product_id" label="商品" width="90" />
        <el-table-column prop="status" label="状态" width="110" />
        <el-table-column prop="model" label="模型" width="140" />
        <el-table-column label="事实快照" min-width="260" show-overflow-tooltip>
          <template #default="{ row }">{{ row.facts ? (row.facts.name_ru || row.facts.offer_id) : '—' }}</template>
        </el-table-column>
        <el-table-column prop="error" label="错误" min-width="160" show-overflow-tooltip />
      </el-table>
      <div style="margin-top:10px;" class="muted">输出 {{ (batchDetail.outputs || []).length }} 张</div>
      <div style="display:flex;gap:10px;flex-wrap:wrap;margin-top:8px;">
        <el-image v-for="o in batchDetail.outputs" :key="o.id" :src="o.url" fit="cover"
          style="width:96px;height:96px;border-radius:8px;border:1px solid #eee;"
          :preview-src-list="(batchDetail.outputs || []).map(x => x.url)" preview-teleported />
      </div>
    </template>
  </el-dialog>


  <el-dialog v-model="previewDialog" title="提示词预览（不会生成图片）" width="820px">
    <div v-for="(item, i) in promptPreview" :key="i" style="margin-bottom:14px;">
      <div class="muted" style="margin-bottom:4px;">{{ item.offer_id }} · {{ item.name_ru }}</div>
      <pre style="background:#f7f9fc;border-radius:8px;padding:10px;font-size:12px;white-space:pre-wrap;max-height:180px;overflow:auto;">{{ item.prompt }}</pre>
      <div v-if="item.missing_variables && item.missing_variables.length" class="muted">
        缺失变量：{{ item.missing_variables.join('、') }}
      </div>
    </div>
    <el-empty v-if="!promptPreview || !promptPreview.length" description="暂无预览" :image-size="70" />
  </el-dialog>

  <el-dialog v-model="storeAssignDialog" title="店铺权限" width="440px">
    <p class="muted" style="margin-top:0;">用户：{{ storeAssignTarget?.username }}（{{ storeAssignTarget?.role }}）</p>
    <el-checkbox-group v-model="storeAssignIds">
      <el-checkbox v-for="s in allStores" :key="s.id" :label="s.id" style="display:block;margin-bottom:6px;">
        {{ s.store_name }}（{{ s.store_code }}）
      </el-checkbox>
    </el-checkbox-group>
    <el-empty v-if="!allStores.length" description="还没有店铺" :image-size="60" />
    <template #footer>
      <el-button @click="storeAssignDialog = false">取消</el-button>
      <el-button type="primary" @click="saveStoreAssign">保存</el-button>
    </template>
  </el-dialog>

  <el-dialog v-model="taskDetailDialog" title="任务详情" width="760px">
    <template v-if="taskDetail">
      <el-descriptions :column="3" border size="small">
        <el-descriptions-item label="任务">#{{ taskDetail.task.id }}</el-descriptions-item>
        <el-descriptions-item label="类型">{{ taskDetail.task.type }}</el-descriptions-item>
        <el-descriptions-item label="状态">{{ taskDetail.task.status }}</el-descriptions-item>
        <el-descriptions-item label="尝试">{{ taskDetail.task.attempt_count }} / {{ taskDetail.task.max_attempts }}</el-descriptions-item>
        <el-descriptions-item label="创建">{{ taskDetail.task.created_at }}</el-descriptions-item>
        <el-descriptions-item label="结束">{{ taskDetail.task.finished_at || '—' }}</el-descriptions-item>
      </el-descriptions>
      <div class="muted" style="margin-top:10px;">Payload</div>
      <pre style="background:#f7f9fc;border-radius:8px;padding:10px;font-size:12px;max-height:160px;overflow:auto;">{{ jsonText(taskDetail.task.payload) }}</pre>
      <div class="muted" style="margin-top:6px;">尝试记录</div>
      <el-table :data="taskDetail.attempts" size="small" max-height="200">
        <el-table-column prop="attempt_no" label="#" width="60" />
        <el-table-column prop="outcome" label="结果" width="110" />
        <el-table-column prop="error_code" label="错误码" width="140" />
        <el-table-column prop="error_message" label="错误" min-width="200" show-overflow-tooltip />
      </el-table>
    </template>
  </el-dialog>
  `,
};

const app = createApp(App);
app.use(ElementPlus, { locale: ElementPlus.zhCn || undefined });
app.mount('#app');