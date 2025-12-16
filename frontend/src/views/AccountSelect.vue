<template>
  <div class="account-select">
    <h1>Select Account</h1>
    <div class="accounts">
      <div v-for="account in accounts" :key="account.id" class="account-card" @click="selectAccount(account)">
        <h3>{{ account.name }}</h3>
        <p>Role: {{ account.role }}</p>
        <p>Click to select this account</p>
      </div>
    </div>

    <div class="actions">
      <button @click="logout" class="logout-btn">Logout</button>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, onMounted } from 'vue'
import { useRouter } from 'vue-router'
import { useAuthStore, type Account } from '../stores/auth'

const router = useRouter()
const authStore = useAuthStore()
const accounts = ref<Account[]>([])

const fetchAccounts = async () => {
  try {
    accounts.value = await authStore.getUserAccounts()
  } catch (err) {
    console.error('Failed to fetch accounts:', err)
  }
}

const selectAccount = async (account: any) => {
  try {
    await authStore.selectAccount(account.id)
    router.push('/dashboard')
  } catch (err) {
    console.error('Failed to select account:', err)
  }
}

const logout = () => {
  authStore.logout()
  router.push('/login')
}

onMounted(() => {
  fetchAccounts()
})
</script>

<style scoped>
.account-select {
  max-width: 600px;
  margin: 50px auto;
  padding: 20px;
  text-align: center;
}

.accounts {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(250px, 1fr));
  gap: 20px;
  margin-bottom: 40px;
}

.account-card {
  border: 2px solid #007bff;
  border-radius: 8px;
  padding: 20px;
  cursor: pointer;
  transition: all 0.3s ease;
  background: white;
}

.account-card:hover {
  background: #f8f9fa;
  transform: translateY(-2px);
  box-shadow: 0 4px 8px rgba(0,0,0,0.1);
}

.account-card h3 {
  margin-top: 0;
  color: #007bff;
}

.create-account {
  border-top: 1px solid #eee;
  padding-top: 30px;
}

.create-btn {
  background: #28a745;
  color: white;
  border: none;
  padding: 12px 24px;
  border-radius: 5px;
  font-size: 16px;
  cursor: pointer;
  transition: background 0.3s ease;
}

.create-btn:hover {
  background: #218838;
}
</style>