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
    const storesLoading = ref(false);
    const storeDialog = ref(false);
    const storeForm = reactive({ store_code: '', store_name: '', client_id: '', api_key: '' });
    const storeSaving = ref(false);
    const health = ref(null);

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

    async function afterLogin() {
      if (route.value === '/stores') await loadStores();
      if (route.value === '/dashboard') await loadHealth();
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

    const current = computed(() => ROUTES.find((r) => r.key === route.value) || ROUTES[0]);
    const isPlaceholder = computed(() => ['/products', '/workbench', '/results', '/reviews', '/uploads', '/tasks', '/logs'].includes(route.value));

    window.addEventListener('hashchange', async () => {
      route.value = parseHash();
      await afterLogin();
    });

    onMounted(loadMe);

    return {
      user, csrf, loading, route, loginForm, loggingIn,
      stores, storesLoading, storeDialog, storeForm, storeSaving,
      health, current, isPlaceholder, ROUTES,
      doLogin, doLogout, loadStores, loadHealth, openStoreDialog, saveStore, testStore, go,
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
        <el-menu-item v-for="r in ROUTES" :key="r.key" :index="r.key">{{ r.title }}</el-menu-item>
      </el-menu>
    </el-aside>

    <el-container>
      <el-header class="header-bar" height="60px">
        <div class="header-title">{{ current.title }}</div>
        <div class="header-right">
          <span class="muted">{{ user.display_name }}（{{ user.role === 'admin' ? '管理员' : user.role }}）</span>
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
  `,
};

const app = createApp(App);
app.use(ElementPlus, { locale: ElementPlus.zhCn || undefined });
app.mount('#app');
