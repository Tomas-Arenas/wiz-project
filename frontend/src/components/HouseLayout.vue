<template>
  <div class="house-layout">
    <div class="floor-plan" 
         ref="floorPlanRef" 
         @click="handleCanvasClick"
         @dblclick="handleDoubleClick"
         @mousedown="handleMouseDown"
         @mousemove="handleMouseMove"
         @mouseup="handleMouseUp">
      
      <!-- Add Appliance Button (top right of map) -->
      <button class="add-appliance-btn" @click="showAddApplianceModal = true" title="Add Appliance">
        ➕ Add Appliance
      </button>

      <!-- Add Room Button (top right, below appliance button) -->
      <button v-if="editMode" class="add-room-btn" @click="showRoomMenu = true" title="Add Room">
        🏠 Add Room
      </button>

      <!-- Edit Mode Toggle (top left of map) -->
      <button class="edit-mode-btn" @click="editMode = !editMode" :class="{ active: editMode }" title="Edit Layout">
        ✏️
      </button>
      <!-- Rooms -->
      <svg class="house-outline" viewBox="0 0 800 600">
        <g v-for="room in rooms" :key="room.id">
          <polygon v-if="room.shape" :points="room.shape.map((p: any) => `${p.x},${p.y}`).join(' ')" fill="none" stroke="#ccc" stroke-width="2"/>
          <rect v-else :x="room.x" :y="room.y" :width="room.width" :height="room.height" fill="none" stroke="#ccc" stroke-width="2"/>
          <text :x="(room.shape ? room.shape.reduce((sum: number, p: any) => sum + p.x, 0) / room.shape.length : room.x + room.width / 2)" 
                :y="(room.shape ? room.shape.reduce((sum: number, p: any) => sum + p.y, 0) / room.shape.length : room.y + room.height / 2)" 
                text-anchor="middle" dominant-baseline="middle" fill="#666" font-size="12">{{ room.name }}</text>
        </g>
        
        <!-- Drawing mode: show current rectangle being drawn -->
        <rect v-if="isDrawingRect" 
              :x="Math.min(rectStart.x, rectEnd.x)" 
              :y="Math.min(rectStart.y, rectEnd.y)"
              :width="Math.abs(rectEnd.x - rectStart.x)"
              :height="Math.abs(rectEnd.y - rectStart.y)"
              fill="none" 
              stroke="#007bff" 
              stroke-width="2" 
              stroke-dasharray="5,5"/>
      </svg>

      <!-- Room delete buttons (only in edit mode) -->
      <div
        v-for="room in rooms"
        :key="'delete-' + room.id"
        v-show="editMode"
        class="room-delete-btn"
        :style="{ 
          left: (room.shape ? room.shape.reduce((sum: number, p: any) => sum + p.x, 0) / room.shape.length : room.x + room.width / 2) - 10 + 'px',
          top: (room.shape ? room.shape.reduce((sum: number, p: any) => sum + p.y, 0) / room.shape.length : room.y + room.height / 2) - 30 + 'px'
        }"
        @click="deleteRoom(room.id)"
      >
        🗑️
      </div>

      <!-- Appliances -->
      <div
        v-for="appliance in appliances"
        :key="appliance.id"
        class="appliance-icon"
        :class="{ 'on': appliance.current_user_name, 'off': !appliance.current_user_name }"
        :style="{ left: appliance.x + 'px', top: appliance.y + 'px' }"
        @mousedown="editMode ? startDrag($event, appliance) : null"
        @click="editMode ? null : handleApplianceClick(appliance)"
        @contextmenu.prevent="editMode ? null : showRoombaMenu($event, appliance)"
      >
        <div class="appliance-label">{{ appliance.name }}</div>
        <div class="appliance-type">{{ appliance.type }}</div>
        
        <!-- Edit button (only in edit mode) -->
        <button 
          v-if="editMode" 
          class="appliance-edit-btn"
          @click.stop="showEditMenu($event, appliance)"
          title="Edit options"
        >
          ✏️
        </button>
        
        <!-- Roomba action buttons -->
        <div v-if="appliance.type === 'roomba' && !editMode" class="roomba-actions">
          <button @click.stop="controlRoomba(appliance, 'start')">START</button>
          <button @click.stop="controlRoomba(appliance, 'stop')">STOP</button>
          <button @click.stop="controlRoomba(appliance, 'dock')">DOCK</button>
        </div>

        <!-- Fiet dimmer controls -->
        <div v-if="appliance.type === 'fiet' && !editMode" class="fiet-controls">
          <input 
            type="range" 
            min="0" 
            max="100" 
            :value="appliance.brightness || 100"
            @input="setBrightness(appliance, ($event.target as HTMLInputElement).value)"
          />
          <span>{{ appliance.brightness || 100 }}%</span>
        </div>
      </div>
    </div>

    <!-- Add Appliance Modal -->
    <div v-if="showAddApplianceModal" class="appliance-modal-overlay" @click="showAddApplianceModal = false">
      <div class="appliance-modal" @click.stop>
        <h3>Add New Appliance</h3>
        <form @submit.prevent="addAppliance">
          <div class="form-group">
            <label>Name:</label>
            <input v-model="newAppliance.name" type="text" required />
          </div>
          <div class="form-group">
            <label>Type:</label>
            <select v-model="newAppliance.type" required>
              <option value="">Select type...</option>
              <option value="light">Light</option>
              <option value="roomba">Roomba</option>
              <option value="fiet">Fiet Dimmer</option>
            </select>
          </div>
          <div class="form-group">
            <label>IP Address:</label>
            <input v-model="newAppliance.ip_address" type="text" required />
          </div>
          <div class="form-group">
            <label>Port:</label>
            <input v-model.number="newAppliance.port" type="number" required />
          </div>
          <div class="form-group">
            <label>Room:</label>
            <select v-model="newAppliance.room_id">
              <option value="">No room</option>
              <option v-for="room in rooms" :key="room.id" :value="room.id">{{ room.name }}</option>
            </select>
          </div>
          <div class="form-buttons">
            <button type="submit">Add Appliance</button>
            <button type="button" @click="showAddApplianceModal = false">Cancel</button>
          </div>
        </form>
      </div>
    </div>

    <!-- Edit Menu Modal -->
    <div v-if="showEditMenuModal" class="appliance-modal-overlay" @click="closeEditMenu">
      <div class="edit-menu-modal" @click.stop>
        <h3>Edit Options</h3>
        <div class="edit-menu-options">
          <button @click="selectedApplianceForMenu && startApplianceEdit(selectedApplianceForMenu)" class="edit-option-btn">
            ✏️ Edit Appliance
          </button>
          <button @click="startRoomCreation('rectangle')" class="edit-option-btn">
            ▭ Add Rectangle Room
          </button>
          <button @click="startRoomCreation('polygon')" class="edit-option-btn">
            ⬡ Add Custom Shape Room
          </button>
        </div>
        <div class="form-buttons">
          <button type="button" @click="closeEditMenu">Cancel</button>
        </div>
      </div>
    </div>

    <!-- Room Menu Modal -->
    <div v-if="showRoomMenu" class="appliance-modal-overlay" @click="showRoomMenu = false">
      <div class="edit-menu-modal" @click.stop>
        <h3>Add Room</h3>
        <div class="edit-menu-options">
          <button @click="startRoomCreation('rectangle'); showRoomMenu = false" class="edit-option-btn">
            ▭ Rectangle Room
          </button>
          <button @click="startRoomCreation('polygon'); showRoomMenu = false" class="edit-option-btn">
            ⬡ Custom Shape Room
          </button>
        </div>
        <div class="form-buttons">
          <button type="button" @click="showRoomMenu = false">Cancel</button>
        </div>
      </div>
    </div>

    <!-- Appliance Edit Modal -->
    <div v-if="editingAppliance" class="appliance-modal-overlay" @click="cancelApplianceEdit">
      <div class="appliance-modal" @click.stop>
        <h3>Edit Appliance</h3>
        <form @submit.prevent="saveApplianceEdit">
          <div class="form-group">
            <label>Name:</label>
            <input v-model="applianceForm.name" type="text" required />
          </div>
          <div class="form-group">
            <label>IP Address:</label>
            <input v-model="applianceForm.ip_address" type="text" required />
          </div>
          <div class="form-group">
            <label>Port:</label>
            <input v-model.number="applianceForm.port" type="number" required />
          </div>
          <div class="form-buttons">
            <button type="submit">Save</button>
            <button type="button" @click="cancelApplianceEdit">Cancel</button>
          </div>
        </form>
      </div>
    </div>

    <!-- Room Creation Controls -->
    <div v-if="editMode && (isDrawingRect || drawingRoom)" class="room-creation-controls">
      <div class="room-controls">
        <input v-model="newRoom.name" placeholder="Room Name" required />
        
        <div v-if="drawingMode === 'rectangle' && !isDrawingRect" class="rectangle-instructions">
          <p>Click and drag to draw a rectangular room</p>
        </div>
        
        <div v-if="drawingMode === 'polygon' && !drawingRoom" class="polygon-instructions">
          <p>Click to add points. Double-click or press Enter to finish. Press Escape to cancel.</p>
          <button @click="startDrawingRoom">Start Drawing</button>
        </div>
        
        <div v-if="drawingMode === 'polygon' && drawingRoom" class="polygon-drawing">
          <p>Points: {{ currentPoints.length }} | Click to add points, Double-click or press Enter to finish, Escape to cancel</p>
          <button @click="finishDrawingRoom">Finish Room</button>
          <button @click="cancelDrawing">Cancel</button>
        </div>
      </div>
    </div>

  </div>
</template>

<script setup lang="ts">
import { ref, onMounted, onUnmounted } from 'vue'
import axios from 'axios'
import type { Appliance, Room } from '../stores/auth'

interface Props {
  appliances: Appliance[]
}

const props = defineProps<Props>()

const emit = defineEmits<{
  refresh: []
}>()

const floorPlanRef = ref<HTMLElement>()
const editMode = ref(false)
const drawingRoom = ref(false)
const currentPoints = ref<{x: number, y: number}[]>([])
const rooms = ref<Room[]>([])
const newRoom = ref({ name: '', x: 0, y: 0, width: 100, height: 100 })

// Rectangle drawing state
const drawingMode = ref<'rectangle' | 'polygon'>('rectangle')
const isDrawingRect = ref(false)
const rectStart = ref({ x: 0, y: 0 })
const rectEnd = ref({ x: 0, y: 0 })

// Drag state
const dragging = ref<Appliance | null>(null)
const dragOffset = ref({ x: 0, y: 0 })

// Appliance editing state
const editingAppliance = ref<Appliance | null>(null)
const applianceForm = ref({ name: '', ip_address: '', port: '' })

// Add appliance state
const showAddApplianceModal = ref(false)
const newAppliance = ref({ name: '', type: '', ip_address: '', port: 0, room_id: null as number | null })

// Edit menu state
const showEditMenuModal = ref(false)
const selectedApplianceForMenu = ref<Appliance | null>(null)
const showRoomMenu = ref(false)

const handleCanvasClick = (event: MouseEvent) => {
  if (!editMode.value || drawingMode.value !== 'polygon' || !drawingRoom.value) return

  const rect = floorPlanRef.value!.getBoundingClientRect()
  const x = event.clientX - rect.left
  const y = event.clientY - rect.top

  currentPoints.value.push({ x, y })
}

const handleMouseDown = (event: MouseEvent) => {
  if (!editMode.value || drawingMode.value !== 'rectangle' || !newRoom.value.name.trim()) return

  event.preventDefault()
  const rect = floorPlanRef.value!.getBoundingClientRect()
  rectStart.value = { x: event.clientX - rect.left, y: event.clientY - rect.top }
  rectEnd.value = { ...rectStart.value }
  isDrawingRect.value = true
}

const handleMouseMove = (event: MouseEvent) => {
  if (!isDrawingRect.value) return

  event.preventDefault()
  const rect = floorPlanRef.value!.getBoundingClientRect()
  rectEnd.value = { x: event.clientX - rect.left, y: event.clientY - rect.top }
}

const handleMouseUp = async (event: MouseEvent) => {
  if (!isDrawingRect.value) return

  event.preventDefault()
  isDrawingRect.value = false

  // Calculate rectangle dimensions
  const x = Math.min(rectStart.value.x, rectEnd.value.x)
  const y = Math.min(rectStart.value.y, rectEnd.value.y)
  const width = Math.abs(rectEnd.value.x - rectStart.value.x)
  const height = Math.abs(rectEnd.value.y - rectStart.value.y)

  // Minimum size check
  if (width < 20 || height < 20) {
    alert('Room must be at least 20x20 pixels')
    return
  }

  try {
    await axios.post('http://localhost:3000/appliance/rooms', {
      name: newRoom.value.name,
      x, y, width, height
    })
    newRoom.value.name = ''
    fetchRooms()
  } catch (err) {
    console.error('Failed to create room:', err)
  }
}

const handleDoubleClick = (event: MouseEvent) => {
  if (!editMode.value || drawingMode.value !== 'polygon' || !drawingRoom.value) return
  
  event.preventDefault()
  finishDrawingRoom()
}

const handleKeyDown = (event: KeyboardEvent) => {
  if (!editMode.value || drawingMode.value !== 'polygon' || !drawingRoom.value) return
  
  if (event.key === 'Enter') {
    event.preventDefault()
    finishDrawingRoom()
  } else if (event.key === 'Escape') {
    event.preventDefault()
    cancelDrawing()
  }
}

const startDrawingRoom = () => {
  drawingRoom.value = true
  currentPoints.value = []
}

const finishDrawingRoom = async () => {
  if (currentPoints.value.length < 3) {
    alert('A room must have at least 3 points')
    return
  }

  try {
    await axios.post('http://localhost:3000/appliance/rooms', {
      name: newRoom.value.name,
      shape: currentPoints.value
    })
    newRoom.value.name = ''
    currentPoints.value = []
    drawingRoom.value = false
    fetchRooms()
  } catch (err) {
    console.error('Failed to create room:', err)
  }
}

const cancelDrawing = () => {
  currentPoints.value = []
  drawingRoom.value = false
}

const deleteRoom = async (roomId: number) => {
  if (!confirm('Are you sure you want to delete this room?')) return

  try {
    await axios.delete(`http://localhost:3000/appliance/rooms/${roomId}`)
    fetchRooms()
    emit('refresh') // Refresh appliances in case any were in the deleted room
  } catch (err) {
    console.error('Failed to delete room:', err)
  }
}

const saveApplianceEdit = async () => {
  if (!editingAppliance.value) return

  try {
    await axios.put(`http://localhost:3000/appliance/${editingAppliance.value.id}`, {
      name: applianceForm.value.name,
      type: editingAppliance.value.type,
      ip_address: applianceForm.value.ip_address,
      port: parseInt(applianceForm.value.port),
      room_id: editingAppliance.value.room_id,
      x: editingAppliance.value.x,
      y: editingAppliance.value.y,
      brightness: editingAppliance.value.brightness
    })
    editingAppliance.value = null
    emit('refresh')
  } catch (err: any) {
    console.error('Failed to update appliance:', err.response?.data?.error)
  }
}

const cancelApplianceEdit = () => {
  editingAppliance.value = null
}

const addAppliance = async () => {
  if (!newAppliance.value.name || !newAppliance.value.type || !newAppliance.value.ip_address || !newAppliance.value.port) {
    alert('Please fill in all required fields')
    return
  }

  try {
    await axios.post('http://localhost:3000/appliance', {
      name: newAppliance.value.name,
      type: newAppliance.value.type,
      ip_address: newAppliance.value.ip_address,
      port: newAppliance.value.port,
      room_id: newAppliance.value.room_id,
      x: Math.random() * 500 + 50, // Random position
      y: Math.random() * 400 + 50
    })
    newAppliance.value = { name: '', type: '', ip_address: '', port: 0, room_id: null }
    showAddApplianceModal.value = false
    emit('refresh')
  } catch (err: any) {
    console.error('Failed to add appliance:', err.response?.data?.error)
    alert('Failed to add appliance: ' + (err.response?.data?.error || 'Unknown error'))
  }
}

const showEditMenu = (event: MouseEvent, appliance: Appliance) => {
  selectedApplianceForMenu.value = appliance
  showEditMenuModal.value = true
}

const closeEditMenu = () => {
  showEditMenuModal.value = false
  selectedApplianceForMenu.value = null
}

const startRoomCreation = (mode: 'rectangle' | 'polygon') => {
  drawingMode.value = mode
  closeEditMenu()
  // The room creation controls will now be visible at the bottom
}

const fetchRooms = async () => {
  try {
    const response = await axios.get('http://localhost:3000/appliance/rooms')
    rooms.value = response.data.map((room: any) => ({
      ...room,
      shape: room.shape ? JSON.parse(room.shape) : null
    }))
  } catch (err) {
    console.error('Failed to fetch rooms:', err)
  }
}

const handleApplianceClick = async (appliance: Appliance) => {
  if (appliance.type === 'light' || appliance.type === 'fiet') {
    await toggleAppliance(appliance)
  }
  // For Roombas, use the buttons
}

const startApplianceEdit = (appliance: Appliance) => {
  editingAppliance.value = appliance
  applianceForm.value = {
    name: appliance.name,
    ip_address: appliance.ip_address,
    port: appliance.port.toString()
  }
}

const showRoombaMenu = (event: MouseEvent, appliance: Appliance) => {
  // Could show context menu, but for now buttons are visible
}

const controlRoomba = async (appliance: Appliance, action: string) => {
  try {
    await axios.post(`http://localhost:3000/appliance/${appliance.id}/${action}`)
    emit('refresh')
  } catch (err) {
    console.error(`Failed to ${action} Roomba:`, err)
  }
}

const setBrightness = async (appliance: Appliance, brightness: string) => {
  try {
    const brightnessValue = parseInt(brightness)
    await axios.post(`http://localhost:3000/appliance/${appliance.id}/brightness`, { brightness: brightnessValue })
    appliance.brightness = brightnessValue
  } catch (err) {
    console.error('Failed to set brightness:', err)
  }
}

const toggleAppliance = async (appliance: Appliance) => {
  try {
    if (appliance.current_user_name) {
      // Turn off
      await axios.post(`http://localhost:3000/appliance/${appliance.id}/off`)
    } else {
      // Turn on
      await axios.post(`http://localhost:3000/appliance/${appliance.id}/on`)
    }
    emit('refresh')
  } catch (err) {
    console.error('Failed to toggle appliance:', err)
  }
}

const startDrag = (event: MouseEvent, appliance: Appliance) => {
  if (!editMode.value) return

  dragging.value = appliance
  const rect = floorPlanRef.value!.getBoundingClientRect()
  dragOffset.value = {
    x: event.clientX - rect.left - appliance.x,
    y: event.clientY - rect.top - appliance.y
  }

  document.addEventListener('mousemove', onDrag)
  document.addEventListener('mouseup', stopDrag)
}

const onDrag = (event: MouseEvent) => {
  if (!dragging.value || !floorPlanRef.value) return

  const rect = floorPlanRef.value.getBoundingClientRect()
  const x = event.clientX - rect.left - dragOffset.value.x
  const y = event.clientY - rect.top - dragOffset.value.y

  dragging.value.x = Math.max(0, Math.min(x, rect.width - 50)) // Keep within bounds
  dragging.value.y = Math.max(0, Math.min(y, rect.height - 50))
}

const stopDrag = async () => {
  if (dragging.value) {
    try {
      await axios.patch(`http://localhost:3000/appliance/${dragging.value.id}/position`, {
        x: dragging.value.x,
        y: dragging.value.y
      })
    } catch (err) {
      console.error('Failed to update position:', err)
    }
  }

  dragging.value = null
  document.removeEventListener('mousemove', onDrag)
  document.removeEventListener('mouseup', stopDrag)
}

onMounted(() => {
  fetchRooms()
  document.addEventListener('keydown', handleKeyDown)
})

onUnmounted(() => {
  document.removeEventListener('keydown', handleKeyDown)
})
</script>

<style scoped>
.house-layout {
  display: flex;
  flex-direction: column;
  height: 100vh;
}

.floor-plan {
  position: relative;
  background: #f5f5f5;
  overflow: hidden;
  width: 800px;
  height: 600px;
  margin: 0 auto;
}

.add-appliance-btn {
  position: absolute;
  top: 10px;
  right: 10px;
  padding: 8px 16px;
  background: #28a745;
  color: white;
  border: none;
  border-radius: 6px;
  cursor: pointer;
  font-size: 14px;
  box-shadow: 0 2px 4px rgba(0,0,0,0.2);
  z-index: 20;
}

.add-appliance-btn:hover {
  background: #218838;
  transform: translateY(-1px);
}

.add-room-btn {
  position: absolute;
  top: 60px;
  right: 10px;
  padding: 8px 16px;
  background: #17a2b8;
  color: white;
  border: none;
  border-radius: 6px;
  cursor: pointer;
  font-size: 14px;
  box-shadow: 0 2px 4px rgba(0,0,0,0.2);
  z-index: 20;
}

.add-room-btn:hover {
  background: #138496;
  transform: translateY(-1px);
}

.edit-mode-btn {
  position: absolute;
  top: 10px;
  left: 10px;
  width: 40px;
  height: 40px;
  background: #6c757d;
  color: white;
  border: none;
  border-radius: 50%;
  cursor: pointer;
  font-size: 18px;
  box-shadow: 0 2px 4px rgba(0,0,0,0.2);
  z-index: 20;
  display: flex;
  align-items: center;
  justify-content: center;
}

.edit-mode-btn:hover {
  background: #5a6268;
  transform: scale(1.05);
}

.edit-mode-btn.active {
  background: #007bff;
}

.house-outline {
  position: absolute;
  width: 100%;
  height: 100%;
  pointer-events: none;
}

.appliance-icon {
  position: absolute;
  width: 60px;
  min-height: 45px;
  border-radius: 6px;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  user-select: none;
  transition: transform 0.2s;
  padding-bottom: 3px;
}

.appliance-icon:hover {
  transform: scale(1.05);
}

.appliance-icon.on {
  background: #4CAF50;
  color: white;
}

.appliance-icon.off {
  background: #ccc;
  color: black;
}

.appliance-label {
  font-weight: bold;
  font-size: 12px;
  text-align: center;
}

.appliance-type {
  font-size: 10px;
  opacity: 0.8;
}

.appliance-edit-btn {
  position: absolute;
  top: -5px;
  right: -5px;
  width: 20px;
  height: 20px;
  background: #007bff;
  color: white;
  border: none;
  border-radius: 50%;
  cursor: pointer;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 12px;
  box-shadow: 0 2px 4px rgba(0,0,0,0.2);
  z-index: 10;
}

.appliance-edit-btn:hover {
  background: #0056b3;
  transform: scale(1.1);
}

.roomba-actions {
  position: absolute;
  bottom: -30px;
  left: 50%;
  transform: translateX(-50%);
  display: flex;
  gap: 2px;
}

.roomba-actions button {
  font-size: 8px;
  padding: 2px 4px;
  background: #007bff;
  color: white;
  border: none;
  border-radius: 2px;
  cursor: pointer;
}

.roomba-actions button:hover {
  background: #0056b3;
}

.fiet-controls {
  position: absolute;
  bottom: -40px;
  left: 50%;
  transform: translateX(-50%);
  display: flex;
  align-items: center;
  gap: 5px;
  background: rgba(255, 255, 255, 0.9);
  padding: 5px;
  border-radius: 4px;
}

.fiet-controls input[type="range"] {
  width: 60px;
}

.fiet-controls span {
  font-size: 10px;
  min-width: 30px;
  text-align: center;
}

.controls {
  padding: 10px;
  background: white;
  border-top: 1px solid #ddd;
}

.controls button {
  padding: 8px 16px;
  background: #007bff;
  color: white;
  border: none;
  border-radius: 4px;
  cursor: pointer;
  margin-right: 10px;
}

.controls button:hover {
  background: #0056b3;
}

.room-controls, .drawing-controls {
  margin-top: 10px;
}

.room-controls {
  padding: 15px;
  background: #f8f9fa;
  border-radius: 8px;
}

.room-controls input {
  margin-bottom: 10px;
  padding: 8px;
  border: 1px solid #ddd;
  border-radius: 4px;
  width: 200px;
}

.drawing-mode-selector {
  display: flex;
  gap: 10px;
  margin-bottom: 15px;
}

.drawing-mode-selector button {
  padding: 8px 16px;
  border: 1px solid #ddd;
  background: white;
  border-radius: 4px;
  cursor: pointer;
}

.drawing-mode-selector button.active {
  background: #007bff;
  color: white;
  border-color: #007bff;
}

.drawing-mode-selector button:hover {
  background: #f0f0f0;
}

.rectangle-instructions, .polygon-instructions, .polygon-drawing {
  margin-top: 10px;
  padding: 10px;
  background: #e9ecef;
  border-radius: 4px;
  font-size: 14px;
}

.rectangle-instructions p, .polygon-instructions p, .polygon-drawing p {
  margin: 0 0 10px 0;
}

.room-delete-btn {
  position: absolute;
  width: 20px;
  height: 20px;
  background: #dc3545;
  color: white;
  border: none;
  border-radius: 50%;
  cursor: pointer;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 12px;
  box-shadow: 0 2px 4px rgba(0,0,0,0.2);
  z-index: 10;
}

.room-delete-btn:hover {
  background: #c82333;
  transform: scale(1.1);
}

.room-controls input {
  padding: 5px;
  margin-right: 10px;
}

.appliance-modal-overlay {
  position: fixed;
  top: 0;
  left: 0;
  right: 0;
  bottom: 0;
  background: rgba(0,0,0,0.5);
  display: flex;
  align-items: center;
  justify-content: center;
  z-index: 1000;
}

.appliance-modal {
  background: white;
  padding: 20px;
  border-radius: 8px;
  box-shadow: 0 4px 12px rgba(0,0,0,0.3);
  max-width: 400px;
  width: 90%;
}

.appliance-modal h3 {
  margin-top: 0;
  margin-bottom: 20px;
  color: #333;
}

.appliance-modal .form-group {
  margin-bottom: 15px;
}

.appliance-modal label {
  display: block;
  margin-bottom: 5px;
  font-weight: bold;
  color: #555;
}

.appliance-modal input,
.appliance-modal select {
  width: 100%;
  padding: 8px;
  border: 1px solid #ddd;
  border-radius: 4px;
  font-size: 14px;
}

.appliance-modal .form-buttons {
  display: flex;
  gap: 10px;
  justify-content: flex-end;
  margin-top: 20px;
}

.appliance-modal .form-buttons button {
  padding: 8px 16px;
  border: none;
  border-radius: 4px;
  cursor: pointer;
  font-size: 14px;
}

.appliance-modal .form-buttons button[type="submit"] {
  background: #28a745;
  color: white;
}

.appliance-modal .form-buttons button[type="button"] {
  background: #6c757d;
  color: white;
}

.edit-instructions {
  margin-top: 20px;
  text-align: center;
}

.edit-instructions p {
  margin: 0 0 15px 0;
  color: #666;
  font-size: 14px;
}

.edit-menu-modal {
  background: white;
  padding: 20px;
  border-radius: 8px;
  box-shadow: 0 4px 12px rgba(0,0,0,0.3);
  max-width: 300px;
  width: 90%;
}

.edit-menu-modal h3 {
  margin-top: 0;
  margin-bottom: 20px;
  color: #333;
  text-align: center;
}

.edit-menu-options {
  display: flex;
  flex-direction: column;
  gap: 10px;
  margin-bottom: 20px;
}

.edit-option-btn {
  padding: 12px 16px;
  background: #f8f9fa;
  border: 1px solid #dee2e6;
  border-radius: 6px;
  cursor: pointer;
  font-size: 14px;
  text-align: left;
  transition: all 0.2s ease;
}

.edit-option-btn:hover {
  background: #e9ecef;
  border-color: #007bff;
}
</style>