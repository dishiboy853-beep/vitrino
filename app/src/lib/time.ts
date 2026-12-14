// Daqiqaga yaxlitlangan vaqt: so'rov matni bir daqiqa davomida bir xil bo'ladi va keshdan olinadi.
export const nowMinute = () => new Date(Math.floor(Date.now() / 60000) * 60000).toISOString();
