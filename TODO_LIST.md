# Wiz Project Enhancement TODO List

## Phase 1: Vue.js Learning Foundation
- [ ] **Vue Basics Review**
  [x] Study Vue 3 Composition API (script setup, ref, reactive)
    [D] learned that using ref on a value will make the value reactive, and using reactive on a object will make it reactive. Script setup is just code available for the template to use.
  [p] Learn Vue Router for navigation
  [] Understand Pinia for state management
  [] Practice with Axios for API calls

- [ ] **Current Codebase Analysis**
  - Review existing components (Login, Register, Dashboard, Admin)
  - Understand authentication flow with JWT
  - Study appliance management system
  - Analyze database schema and API endpoints

## Phase 2: API Research & Planning
- [ ] **Ring Camera API Research**
  - Research Ring API documentation
  - Understand authentication requirements
  - Study live feed streaming capabilities
  - Document API endpoints needed

- [ ] **iRobot Roomba API Research**
  - Research iRobot API or MQTT protocol
  - Find battery status endpoints
  - Study cleaning commands
  - Research charging commands
  - Document all available API methods

- [ ] **Shared Device Usage Tracking**
  - Design new usage tracking for shared devices
  - Plan database schema changes for split usage
  - Consider how to track "household usage" vs individual usage

## Phase 3: Device Type System
- [ ] **Extend Appliance Model**
  - Add device_type field (light, camera, robot)
  - Update database schema
  - Modify API endpoints to handle different device types
  - Create device-specific action handlers

- [ ] **Device-Specific UI Components**
  - Create CameraViewer component for Ring feeds
  - Create RobotControls component for Roomba
  - Update Dashboard to render different controls per device type

## Phase 4: Ring Camera Integration
- [ ] **Ring Authentication**
  - Implement Ring API authentication flow
  - Store API credentials securely
  - Handle token refresh

- [ ] **Live Feed Implementation**
  - Create live video streaming component
  - Handle WebRTC or HLS streaming
  - Add camera controls (if available)
  - Implement error handling for offline cameras

## Phase 5: Roomba Integration
- [ ] **Roomba Connection**
  - Implement iRobot API authentication
  - Set up MQTT connection for real-time status
  - Handle device discovery

- [ ] **Roomba Controls**
  - Implement start cleaning command
  - Add battery status checking
  - Create "send to charge" functionality
  - Handle cleaning status updates

- [ ] **Smart Automation**
  - Prevent cleaning if battery < 20%
  - Auto-send to charge when cleaning completes
  - Show cleaning progress and ETA

## Phase 6: Usage Tracking Overhaul
- [ ] **Shared Device Tracking**
  - Modify usage_logs table for shared devices
  - Implement household-wide usage calculation
  - Update admin dashboard to show split usage
  - Create usage reports per device type

- [ ] **Cost Splitting Logic**
  - Calculate electricity usage for shared devices
  - Split costs equally among account users
  - Show individual and household totals

## Phase 7: UI/UX Improvements
- [ ] **Device-Specific Dashboards**
  - Create camera grid view
  - Add robot status dashboard
  - Improve appliance control interface

- [ ] **Real-time Updates**
  - Implement WebSocket or polling for device status
  - Show live battery levels, cleaning status
  - Update camera feeds automatically

- [ ] **Error Handling & Notifications**
  - Add toast notifications for device actions
  - Handle offline devices gracefully
  - Show connection status indicators

## Phase 8: Testing & Deployment
- [ ] **Integration Testing**
  - Test Ring camera live feeds
  - Test Roomba commands and status
  - Verify usage tracking accuracy

- [ ] **User Experience Testing**
  - Test with multiple users in account
  - Verify admin vs user permissions
  - Check mobile responsiveness

- [ ] **Security Review**
  - Audit API key storage
  - Review authentication flows
  - Ensure proper access controls

## Learning Resources
- [Vue 3 Docs](https://vuejs.org/guide/introduction.html)
- [Pinia State Management](https://pinia.vuejs.org/)
- [Ring API Docs](https://developer.ring.com/)
- [iRobot API Research](https://github.com/koalazak/dorita980)
- [WebRTC for Video](https://webrtc.org/)

## Next Steps
1. Start with Phase 1 - get comfortable with the current Vue codebase
2. Move to Phase 2 - research the APIs you'll need
3. Begin implementation with device type system (Phase 3)
4. Tackle one device at a time (Ring first, then Roomba)</content>
<parameter name="filePath">c:/Users/tomas/wiz-project/TODO_LIST.md