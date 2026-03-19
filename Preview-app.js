// file: preview-app.js
import express from 'express';
import { WebSocketServer } from 'ws';
import { generateBehaviorOptimizedDigest, triggerPredictiveAlerts } from './digest.js';
import { getDigestAnalytics } from './analytics.js';
import { broadcastActivity } from './realtime_ws_server.js';

const app = express();
app.use(express.json());

// ---------- WebSocket Server for real-time updates ----------
const wss = new WebSocketServer({ port: 8080 });
wss.on('connection', (ws, req) => {
    const userId = req.url.split('userId=')[1];
    ws.userId = userId;
    ws.on('message', (msg) => console.log(`WS message from ${userId}: ${msg}`));
});
export { wss };

// Broadcast helper
export const sendRealTimeUpdate = (userId, activity) => {
    wss.clients.forEach(client => {
        if (client.userId == userId && client.readyState === 1) {
            client.send(JSON.stringify({ type: 'new_activity', activity }));
        }
    });
};

// ---------- Preview Page Route ----------
app.get('/app/preview/:userId', async (req, res) => {
    const userId = req.params.userId;
    const period = 'daily';

    // Generate digest HTML
    const digestHTML = await generateBehaviorOptimizedDigest(userId, period);

    // Fetch analytics
    const analytics = await getDigestAnalytics(period);

    res.send(`
    <html>
    <head>
        <title>Full App Preview - User ${userId}</title>
        <style>
            body { background:#111; color:#fff; font-family: Arial; }
            .container { display:flex; gap:20px; flex-wrap: wrap; }
            .panel { flex:1 1 400px; background:#222; padding:20px; border-radius:8px; margin-bottom:20px; }
            button, a { margin:5px 0; padding:6px 12px; border:none; border-radius:4px; cursor:pointer; }
        </style>
    </head>
    <body>
        <h1>Full App Preview for User ${userId}</h1>
        <div class="container">
            <div class="panel" id="digest-preview">
                <h2>Digest Preview</h2>
                <div id="alerts-container"></div>
                ${digestHTML}
                <a href="/digest/download?userId=${userId}&period=${period}" style="background:#FFD700; color:#222; display:inline-block;">Download PDF</a>
                <button onclick="exportDigestToCalendar(${userId}, '${period}')">Add to Calendar</button>
            </div>
            <div class="panel" id="analytics-dashboard">
                <h2>Analytics Dashboard</h2>
                <ul>
                    <li>Email Opens: ${analytics.emailOpens}</li>
                    <li>Activity Clicks: ${analytics.activityClicks}</li>
                    <li>PDF Downloads: ${analytics.pdfDownloads}</li>
                    <li>Calendar Exports: ${analytics.calendarExports}</li>
                    <li>Social Shares: ${analytics.socialShares}</li>
                    <li>Predictive Alert Interactions: ${analytics.alertInteractions}</li>
                </ul>
            </div>
        </div>
        <script>
            // ---------- WebSocket client ----------
            const userId = ${userId};
            const ws = new WebSocket('ws://localhost:8080?userId=' + userId);
            ws.onmessage = (event) => {
                const data = JSON.parse(event.data);
                if(data.type === 'new_activity' || data.type === 'predictive_alert'){
                    const div = document.createElement('div');
                    div.style.background = '#FF4500';
                    div.style.color = '#fff';
                    div.style.padding = '8px';
                    div.style.margin = '5px 0';
                    div.innerText = '⚡ ' + data.activity.title;
                    document.getElementById('alerts-container').prepend(div);
                }
            };

            // ---------- Calendar export stub ----------
            function exportDigestToCalendar(userId, period){
                alert('Calendar export triggered for User ' + userId);
            }

            // ---------- Social share stub ----------
            function shareDigestHighlight(userId, activityId, platform){
                alert('Shared activity ' + activityId + ' on ' + platform);
            }

            // ---------- Simulate flash event ----------
            function simulateFlashEvent(title){
                ws.send(JSON.stringify({ type:'new_activity', activity:{title} }));
            }
        </script>
    </body>
    </html>
    `);
});

// ---------- Start Express ----------
app.listen(3000, () => console.log('Preview app running on http://localhost:3000'));
