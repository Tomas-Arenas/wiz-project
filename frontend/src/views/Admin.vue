<template>
  <div class="admin">
    <header>
      <h1>Admin Panel</h1>
      <button @click="goBack">Back to Dashboard</button>
    </header>

    <div class="appliances">
      <h2>Appliances</h2>
      <ul>
        <li v-for="appliance in appliances" :key="appliance.id">
          {{ appliance.name }} ({{ appliance.ip_address }}:{{ appliance.port }})
          <button @click="editAppliance(appliance)">Edit</button>
          <button @click="deleteAppliance(appliance.id)">Delete</button>
        </li>
      </ul>

      <h3>{{ editingAppliance ? 'Edit Appliance' : 'Add New Appliance' }}</h3>
      <form @submit.prevent="saveAppliance">
        <input v-model="applianceForm.name" type="text" placeholder="Name" required />
        <select v-model="applianceForm.type" required>
          <option value="light">Light Bulb</option>
          <option value="fiet">Fiet Dimmer Switch</option>
          <option value="roomba">Roomba</option>
        </select>
        <input v-model="applianceForm.ip_address" type="text" placeholder="IP Address" required />
        <input v-model="applianceForm.port" type="number" placeholder="Port" required />
        <input v-model.number="applianceForm.x" type="number" placeholder="X Position" />
        <input v-model.number="applianceForm.y" type="number" placeholder="Y Position" />
        
        <!-- Fiet-specific fields -->
        <div v-if="applianceForm.type === 'fiet'">
          <input v-model.number="applianceForm.brightness" type="number" placeholder="Brightness (0-100)" min="0" max="100" />
        </div>
        
        <button type="submit" :disabled="loading">{{ editingAppliance ? 'Update' : 'Add' }} Appliance</button>
        <button v-if="editingAppliance" type="button" @click="cancelEdit">Cancel</button>
      </form>
    </div>

    <div class="users">
      <h2>Users</h2>
      <ul>
        <li v-for="user in users" :key="user.id">
          {{ user.username }} ({{ user.role }})
        </li>
      </ul>

      <h3>Add New User</h3>
      <form @submit.prevent="addUser">
        <input v-model="newUsername" type="text" placeholder="Username" required />
        <input v-model="newPassword" type="password" placeholder="Password" required />
        <select v-model="newRole">
          <option value="user">User</option>
          <option value="admin">Admin</option>
        </select>
        <button type="submit" :disabled="loading">Add User</button>
      </form>
    </div>

    <div class="usage">
      <h2>Account Usage</h2>
      <ul v-if="usage.length">
        <li v-for="log in usage" :key="log.id">
          {{ log.username }}: {{ log.action.toUpperCase() }} {{ log.appliance_name }} at {{ new Date(log.timestamp).toLocaleString() }}
        </li>
      </ul>
      <p v-else>No usage logs yet.</p>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, onMounted } from 'vue'
import { useRouter } from 'vue-router'
import axios from 'axios'
import type { Appliance } from '../stores/auth'

const router = useRouter()

const users = ref<any[]>([])
const appliances = ref<Appliance[]>([])
const usage = ref<any[]>([])
const newUsername = ref('')
const newPassword = ref('')
const newRole = ref('user')
const applianceForm = ref({ name: '', type: 'light', ip_address: '', port: '', x: 0, y: 0, brightness: 100, config: { blid: '', password: '' } })
const editingAppliance = ref<Appliance | null>(null)
const loading = ref(false)

const goBack = () => {
  router.push('/dashboard')
}

const fetchUsers = async () => {
  try {
    const response = await axios.get('http://localhost:3000/auth/users')
    users.value = response.data
  } catch (err) {
    console.error('Failed to fetch users:', err)
  }
}

const fetchAppliances = async () => {
  try {
    const response = await axios.get('http://localhost:3000/appliance')
    appliances.value = response.data
  } catch (err) {
    console.error('Failed to fetch appliances:', err)
  }
}

const addUser = async () => {
  loading.value = true
  try {
    await axios.post('http://localhost:3000/auth/users', {
      username: newUsername.value,
      password: newPassword.value,
      role: newRole.value
    })
    newUsername.value = ''
    newPassword.value = ''
    newRole.value = 'user'
    fetchUsers()
  } catch (err: any) {
    console.error('Failed to add user:', err.response?.data?.error)
  } finally {
    loading.value = false
  }
}

const editAppliance = (appliance: any) => {
  editingAppliance.value = appliance
  // Parse config if it exists
  let config = { blid: '', password: '' }
  if (appliance.config) {
    try {
      config = { ...config, ...JSON.parse(appliance.config) }
    } catch (e) {
      console.warn('Failed to parse appliance config:', e)
    }
  }
  applianceForm.value = { ...appliance, config }
}

const cancelEdit = () => {
  editingAppliance.value = null
  applianceForm.value = { name: '', type: 'light', ip_address: '', port: '', x: 0, y: 0, brightness: 100, config: { blid: '', password: '' } }
}

const saveAppliance = async () => {
  loading.value = true
  try {
    if (editingAppliance.value) {
      await axios.put(`http://localhost:3000/appliance/${editingAppliance.value.id}`, applianceForm.value)
    } else {
      await axios.post('http://localhost:3000/appliance', applianceForm.value)
    }
    applianceForm.value = { name: '', type: 'light', ip_address: '', port: '', x: 0, y: 0, brightness: 100, config: { blid: '', password: '' } }
    editingAppliance.value = null
    fetchAppliances()
  } catch (err: any) {
    console.error('Failed to save appliance:', err.response?.data?.error)
  } finally {
    loading.value = false
  }
}

const deleteAppliance = async (id: number) => {
  if (!confirm('Are you sure you want to delete this appliance?')) return
  try {
    await axios.delete(`http://localhost:3000/appliance/${id}`)
    fetchAppliances()
  } catch (err) {
    console.error('Failed to delete appliance:', err)
  }
}

const fetchUsage = async () => {
  try {
    const response = await axios.get('http://localhost:3000/appliance/usage/account')
    usage.value = response.data
  } catch (err) {
    console.error('Failed to fetch usage:', err)
  }
}

onMounted(() => {
  fetchUsers()
  fetchAppliances()
  fetchUsage()
})
</script>

<style scoped>
.admin {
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

.appliances ul {
  list-style: none;
  padding: 0;
  margin-bottom: 20px;
}

.appliances li {
  padding: 5px 0;
  border-bottom: 1px solid #eee;
  display: flex;
  justify-content: space-between;
  align-items: center;
}

.appliances form {
  margin-top: 20px;
}

.appliances input {
  display: block;
  width: 100%;
  margin-bottom: 10px;
  padding: 8px;
}

.appliances button {
  padding: 8px 16px;
  background: #007bff;
  color: white;
  border: none;
  border-radius: 3px;
  cursor: pointer;
  margin-right: 10px;
}

.appliances button:disabled {
  background: #ccc;
}

.usage ul {
  list-style: none;
  padding: 0;
}

.usage li {
  padding: 5px 0;
  border-bottom: 1px solid #eee;
}
</style>