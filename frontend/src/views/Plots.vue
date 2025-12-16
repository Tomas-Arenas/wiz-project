<template>
  <div class="plots-container">
    <h1>Plots</h1>

    <!-- File Upload -->
    <div class="upload-section">
      <h2>Upload CSV Dataset</h2>
      <form @submit.prevent="uploadFile">
        <input type="file" accept=".csv" @change="handleFileSelect" required />
        <input type="text" v-model="datasetName" placeholder="Dataset name" required />
        <button type="submit" :disabled="!selectedFile || uploading">Upload</button>
      </form>
      <p v-if="uploadMessage">{{ uploadMessage }}</p>
    </div>

    <!-- Datasets List -->
    <div class="datasets-section">
      <h2>Your Datasets</h2>
      <ul>
        <li v-for="dataset in datasets" :key="dataset.id" @click="selectDataset(dataset)">
          {{ dataset.name }} ({{ new Date(dataset.created_at).toLocaleDateString() }})
        </li>
      </ul>
    </div>

    <!-- Plot Controls -->
    <div v-if="selectedDataset" class="plot-controls">
      <h2>Create Plot</h2>
      <select v-model="plotType">
        <option value="timeline">Timeline (Line Chart)</option>
        <option value="histogram">Histogram</option>
        <option value="pie">Pie Chart</option>
        <option value="scatter2d">2D Scatter Plot</option>
        <option value="line2d">2D Line Plot</option>
        <option value="scatter3d">3D Scatter Plot</option>
      </select>

      <div class="axis-select">
        <label>X Axis:</label>
        <select v-model="xColumn">
          <option v-for="col in columns" :key="col" :value="col">{{ col }}</option>
        </select>

        <label>Y Axis:</label>
        <select v-model="yColumn">
          <option v-for="col in columns" :key="col" :value="col">{{ col }}</option>
        </select>

        <label v-if="plotType === 'scatter3d' || plotType === 'histogram'">Z Axis:</label>
        <select v-if="plotType === 'scatter3d' || plotType === 'histogram'" v-model="zColumn">
          <option v-for="col in columns" :key="col" :value="col">{{ col }}</option>
        </select>

        <label v-if="plotType === 'pie'">Values:</label>
        <select v-if="plotType === 'pie'" v-model="valueColumn">
          <option v-for="col in columns" :key="col" :value="col">{{ col }}</option>
        </select>

        <label v-if="plotType === 'pie'">Labels:</label>
        <select v-if="plotType === 'pie'" v-model="labelColumn">
          <option v-for="col in columns" :key="col" :value="col">{{ col }}</option>
        </select>
      </div>

      <button @click="generatePlot">Generate Plot</button>
    </div>

    <!-- Plot Display -->
    <div v-if="plotData" class="plot-display">
      <div ref="plotContainer"></div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, onMounted, computed } from 'vue';
import Plotly from 'plotly.js/dist/plotly';
import axios from 'axios';
import { useAuthStore } from '../stores/auth';

const authStore = useAuthStore();

const selectedFile = ref<File | null>(null);
const datasetName = ref('');
const uploading = ref(false);
const uploadMessage = ref('');
const datasets = ref<any[]>([]);
const selectedDataset = ref<any>(null);
const datasetData = ref<any[]>([]);
const plotType = ref('timeline');
const xColumn = ref('');
const yColumn = ref('');
const zColumn = ref('');
const valueColumn = ref('');
const labelColumn = ref('');
const plotContainer = ref<HTMLElement>();
const plotData = ref<any>(null);

const columns = computed(() => {
  if (datasetData.value.length === 0) return [];
  return Object.keys(datasetData.value[0]);
});

const handleFileSelect = (event: Event) => {
  const target = event.target as HTMLInputElement;
  selectedFile.value = target.files?.[0] || null;
};

const uploadFile = async () => {
  if (!selectedFile.value) return;

  uploading.value = true;
  uploadMessage.value = '';

  const formData = new FormData();
  formData.append('file', selectedFile.value);
  formData.append('name', datasetName.value);
  formData.append('accountId', authStore.currentAccount!.id.toString());

  try {
    const response = await axios.post('http://localhost:3000/data/upload', formData, {
      headers: {
        'Content-Type': 'multipart/form-data',
        Authorization: `Bearer ${authStore.token}`,
      },
    });
    uploadMessage.value = response.data.message;
    loadDatasets();
  } catch (error: any) {
    uploadMessage.value = error.response?.data?.error || 'Upload failed';
  } finally {
    uploading.value = false;
  }
};

const loadDatasets = async () => {
  try {
    const response = await axios.get('http://localhost:3000/data', {
      params: { accountId: authStore.currentAccount!.id },
      headers: { Authorization: `Bearer ${authStore.token}` },
    });
    datasets.value = response.data;
  } catch (error) {
    console.error('Failed to load datasets:', error);
  }
};

const selectDataset = async (dataset: any) => {
  selectedDataset.value = dataset;
  try {
    const response = await axios.get(`http://localhost:3000/data/${dataset.id}`, {
      headers: { Authorization: `Bearer ${authStore.token}` },
    });
    datasetData.value = response.data.data;
    // Reset selections
    xColumn.value = columns.value[0] || '';
    yColumn.value = columns.value[1] || '';
    zColumn.value = columns.value[2] || '';
    valueColumn.value = columns.value[0] || '';
    labelColumn.value = columns.value[1] || '';
  } catch (error) {
    console.error('Failed to load dataset data:', error);
  }
};

const generatePlot = () => {
  if (!plotContainer.value) return;

  let data: any[] = [];
  const layout: any = { title: `${plotType.value} of ${selectedDataset.value.name}` };

  switch (plotType.value) {
    case 'timeline':
    case 'line2d':
      data = [{
        x: datasetData.value.map((row: any) => row[xColumn.value]),
        y: datasetData.value.map((row: any) => parseFloat(row[yColumn.value]) || 0),
        type: 'scatter',
        mode: 'lines+markers',
      }];
      break;
    case 'histogram':
      data = [{
        x: datasetData.value.map((row: any) => parseFloat(row[xColumn.value]) || 0),
        type: 'histogram',
      }];
      break;
    case 'pie':
      data = [{
        values: datasetData.value.map((row: any) => parseFloat(row[valueColumn.value]) || 0),
        labels: datasetData.value.map((row: any) => row[labelColumn.value]),
        type: 'pie',
      }];
      break;
    case 'scatter2d':
      data = [{
        x: datasetData.value.map((row: any) => parseFloat(row[xColumn.value]) || 0),
        y: datasetData.value.map((row: any) => parseFloat(row[yColumn.value]) || 0),
        mode: 'markers',
        type: 'scatter',
      }];
      break;
    case 'scatter3d':
      data = [{
        x: datasetData.value.map((row: any) => parseFloat(row[xColumn.value]) || 0),
        y: datasetData.value.map((row: any) => parseFloat(row[yColumn.value]) || 0),
        z: datasetData.value.map((row: any) => parseFloat(row[zColumn.value]) || 0),
        mode: 'markers',
        type: 'scatter3d',
      }];
      break;
  }

  Plotly.newPlot(plotContainer.value, data, layout);
  plotData.value = { data, layout };
};

onMounted(() => {
  loadDatasets();
});
</script>

<style scoped>
.plots-container {
  padding: 20px;
}

.upload-section, .datasets-section, .plot-controls {
  margin-bottom: 30px;
}

ul {
  list-style: none;
  padding: 0;
}

li {
  cursor: pointer;
  padding: 10px;
  border: 1px solid #ccc;
  margin-bottom: 5px;
  background: #f9f9f9;
}

li:hover {
  background: #e9e9e9;
}

.axis-select {
  margin-top: 10px;
}

.axis-select label {
  display: block;
  margin-top: 10px;
}

.axis-select select {
  margin-left: 10px;
}

.plot-display {
  margin-top: 30px;
  border: 1px solid #ccc;
  padding: 10px;
}
</style>