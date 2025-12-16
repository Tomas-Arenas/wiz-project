import { defineStore } from 'pinia'
import axios from 'axios'

interface User {
  id: number
  username: string
  role: string
}

export interface Account {
  id: number
  name: string
  role: string
}

export interface Appliance {
  id: number
  name: string
  type: string
  ip_address: string
  port: number
  room_id?: number
  x: number
  y: number
  brightness?: number
  config: any
  current_user_name?: string
}

export interface Room {
  id: number
  name: string
  x: number
  y: number
  width: number
  height: number
  shape?: any
}

export const useAuthStore = defineStore('auth', {
  state: () => ({
    user: null as User | null,
    selectedAccount: null as Account | null,
    token: localStorage.getItem('token') || ''
  }),

  getters: {
    isAuthenticated: (state) => !!state.token,
    isAdmin: (state) => state.user?.role === 'admin'
  },

  actions: {
    async login(username: string, password: string) {
      const response = await axios.post('http://localhost:3000/auth/login', { username, password })
      this.token = response.data.token
      this.user = response.data.user
      localStorage.setItem('token', this.token)
      axios.defaults.headers.common['Authorization'] = `Bearer ${this.token}`
    },

    async selectAccount(accountId: number) {
      const response = await axios.post('http://localhost:3000/auth/select-account', { accountId })
      this.token = response.data.token
      this.selectedAccount = response.data.account
      localStorage.setItem('token', this.token)
      axios.defaults.headers.common['Authorization'] = `Bearer ${this.token}`
    },

    async getUserAccounts() {
      const response = await axios.get('http://localhost:3000/auth/user/accounts')
      return response.data
    },

    async register(accountName: string, username: string, password: string) {
      const response = await axios.post('http://localhost:3000/auth/register', { accountName, username, password })
      this.token = response.data.token
      this.user = response.data.user
      this.selectedAccount = response.data.account
      localStorage.setItem('token', this.token)
      axios.defaults.headers.common['Authorization'] = `Bearer ${this.token}`
    },

    logout() {
      this.user = null
      this.selectedAccount = null
      this.token = ''
      localStorage.removeItem('token')
      delete axios.defaults.headers.common['Authorization']
    },

    initializeAuth() {
      if (this.token) {
        axios.defaults.headers.common['Authorization'] = `Bearer ${this.token}`
        // Validate token and set user/selectedAccount
        try {
          const parts = this.token.split('.')
          if (parts.length === 3 && parts[1]) {
            const decoded = JSON.parse(atob(parts[1]))
            this.user = {
              id: decoded.id,
              username: decoded.username,
              role: decoded.role
            }
            if (decoded.account_id) {
              // We need to fetch account details since they're not in the token
              this.fetchAccountDetails(decoded.account_id)
            }
          } else {
            // Invalid token format
            this.logout()
          }
        } catch (error) {
          // Invalid token, clear it
          this.logout()
        }
      }
    },

    async fetchAccountDetails(accountId: number) {
      try {
        const response = await axios.get('http://localhost:3000/auth/user/accounts')
        const account = response.data.find((acc: any) => acc.id === accountId)
        if (account) {
          this.selectedAccount = account
        }
      } catch (error) {
        console.error('Failed to fetch account details:', error)
      }
    }
  }
})