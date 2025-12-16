import { createRouter, createWebHistory } from 'vue-router'
import Login from './views/Login.vue'
import Dashboard from './views/Dashboard.vue'
import Admin from './views/Admin.vue'
import Register from './views/Register.vue'
import AccountSelect from './views/AccountSelect.vue'
import Plots from './views/Plots.vue'

const routes = [
  { path: '/', redirect: '/login' },
  { path: '/login', component: Login },
  { path: '/account-select', component: AccountSelect, meta: { requiresAuth: true } },
  { path: '/register', component: Register },
  { path: '/dashboard', component: Dashboard, meta: { requiresAuth: true, requiresAccount: true } },
  { path: '/admin', component: Admin, meta: { requiresAuth: true, requiresAccount: true, requiresAdmin: true } },
  { path: '/plots', component: Plots, meta: { requiresAuth: true, requiresAccount: true } }
]

const router = createRouter({
  history: createWebHistory(),
  routes
})

export default router