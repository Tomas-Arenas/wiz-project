<template>
  <div class="dashboard">
    <header>
      <h1>Dashboard</h1>
      <div class="user-info">
        <span>Welcome, {{ authStore.user?.username }}</span>
        <button @click="logout">Logout</button>
      </div>
    </header>

    <HouseLayout :appliances="appliances" @refresh="fetchAppliances" />

    <div v-if="authStore.isAdmin" class="admin-link">
      <router-link to="/admin">View Admin Panel</router-link>
    </div>

    <div class="plots-link">
      <router-link to="/plots">View Plots</router-link>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, onMounted } from 'vue'
import { useRouter } from 'vue-router'
import axios from 'axios'
import { useAuthStore } from '../stores/auth'
import HouseLayout from '../components/HouseLayout.vue'
import type { Appliance } from '../stores/auth'

const router = useRouter()
const authStore = useAuthStore()

const appliances = ref<Appliance[]>([])

const logout = () => {
  authStore.logout()
  router.push('/login')
}

const fetchAppliances = async () => {
  try {
    const response = await axios.get('http://localhost:3000/appliance')
    appliances.value = response.data
  } catch (err) {
    console.error('Failed to fetch appliances:', err)
  }
}

onMounted(() => {
  fetchAppliances()
})
</script>

<style scoped>
.dashboard {
  max-width: 800px;
  margin: 0 auto;
  padding: 20px;
}

header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 30px;
}

button {
  margin: 0 10px;
  padding: 10px 20px;
  background: #007bff;
  color: white;
  border: none;
  border-radius: 3px;
  cursor: pointer;
}

button:disabled {
  background: #ccc;
}

.admin-link {
  margin-top: 30px;
  text-align: center;
}
</style>