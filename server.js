const express = require('express');
const path = require('path');
const app = express();
app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

app.post('/api/metrics', async (req, res) => {
  res.json({
    success: true,
    data: {
      impressions: Math.floor(Math.random()*1000),
      reach: Math.floor(Math.random()*800),
      clicks: Math.floor(Math.random()*200),
      views: Math.floor(Math.random()*1500)
    }
  });
});

app.get('*', (req,res)=>{
  res.sendFile(path.join(__dirname,'public','index.html'));
});

app.listen(process.env.PORT || 10000);
