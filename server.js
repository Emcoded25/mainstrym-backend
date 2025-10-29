const express = require('express');
const cors = require('cors');
const bodyParser = require('body-parser');

const app = express();
const PORT = process.env.PORT || 3000;

// Middleware
app.use(cors());
app.use(bodyParser.json());

// In-memory storage (use database in production)
let nodes = []; // MainFraym nodes
let videos = []; // Uploaded videos

// ==================== NODE ENDPOINTS ====================

// Register a node
app.post('/api/nodes/register', (req, res) => {
  const { nodeId, deviceInfo, location } = req.body;
  
  // Check if node already exists
  const existingNode = nodes.find(n => n.nodeId === nodeId);
  
  if (existingNode) {
    // Update existing node
    existingNode.lastSeen = Date.now();
    existingNode.deviceInfo = deviceInfo;
  } else {
    // Add new node
    nodes.push({
      nodeId,
      deviceInfo,
      location,
      chunksHosted: 0,
      storageUsed: 0,
      earnings: 0,
      joinedAt: Date.now(),
      lastSeen: Date.now(),
      status: 'active',
    });
  }
  
  console.log(`✅ Node registered: ${nodeId}`);
  res.json({ success: true, totalNodes: nodes.length });
});

// Report node uptime
app.post('/api/nodes/uptime', (req, res) => {
  const { nodeId, chunksHosted, storageUsed } = req.body;
  
  const node = nodes.find(n => n.nodeId === nodeId);
  
  if (node) {
    node.lastSeen = Date.now();
    node.chunksHosted = chunksHosted;
    node.storageUsed = storageUsed;
    node.earnings = chunksHosted * 0.5; // 0.5 HBAR per chunk
    node.status = 'active';
    
    res.json({ success: true, earnings: node.earnings });
  } else {
    res.status(404).json({ error: 'Node not found' });
  }
});

// Get active nodes
app.get('/api/nodes', (req, res) => {
  // Filter nodes active in last 5 minutes
  const activeNodes = nodes.filter(n => 
    Date.now() - n.lastSeen < 5 * 60 * 1000
  );
  
  res.json({ nodes: activeNodes, total: activeNodes.length });
});

// ==================== VIDEO ENDPOINTS ====================

// Upload video metadata
app.post('/api/videos/upload', (req, res) => {
  const { title, creator, ipfsHash, duration, thumbnail } = req.body;
  
  const video = {
    id: `vid_${Date.now()}`,
    title,
    creator,
    ipfsHash,
    duration: duration || '0:00',
    thumbnail: thumbnail || 'https://via.placeholder.com/300x200',
    views: 0,
    uploadedAt: Date.now(),
    hostedBy: [], // Will be populated by nodes
  };
  
  videos.push(video);
  
  console.log(`✅ Video uploaded: ${video.title}`);
  res.json({ success: true, video });
});

// Get all videos
app.get('/api/videos', (req, res) => {
  // Sort by newest first
  const sortedVideos = videos.sort((a, b) => b.uploadedAt - a.uploadedAt);
  
  res.json({ videos: sortedVideos, total: videos.length });
});

// Get single video
app.get('/api/videos/:id', (req, res) => {
  const video = videos.find(v => v.id === req.params.id);
  
  if (video) {
    video.views += 1; // Increment view count
    res.json({ video });
  } else {
    res.status(404).json({ error: 'Video not found' });
  }
});

// Get video URL (from nodes or IPFS)
app.post('/api/videos/url', (req, res) => {
  const { videoId } = req.body;
  
  const video = videos.find(v => v.id === videoId);
  
  if (!video) {
    return res.status(404).json({ error: 'Video not found' });
  }
  
  // Find active nodes hosting this video
  const activeNodes = nodes.filter(n => 
    Date.now() - n.lastSeen < 5 * 60 * 1000 &&
    n.status === 'active'
  );
  
  if (activeNodes.length > 0) {
    // Return URL from a random active node
    const randomNode = activeNodes[Math.floor(Math.random() * activeNodes.length)];
    res.json({
      url: `https://node-${randomNode.nodeId}.example.com/${videoId}`,
      source: 'node',
      nodeId: randomNode.nodeId,
    });
  } else {
    // Fallback to IPFS
    res.json({
      url: `https://w3s.link/ipfs/${video.ipfsHash}`,
      source: 'ipfs',
    });
  }
});

// ==================== STATS ENDPOINTS ====================

// Get network stats
app.get('/api/stats', (req, res) => {
  const activeNodes = nodes.filter(n => 
    Date.now() - n.lastSeen < 5 * 60 * 1000
  );
  
  const totalStorage = nodes.reduce((sum, n) => sum + (n.storageUsed || 0), 0);
  const totalChunks = nodes.reduce((sum, n) => sum + (n.chunksHosted || 0), 0);
  const totalViews = videos.reduce((sum, v) => sum + (v.views || 0), 0);
  
  res.json({
    nodes: {
      total: nodes.length,
      active: activeNodes.length,
    },
    videos: {
      total: videos.length,
    },
    storage: {
      totalMB: totalStorage,
      totalChunks: totalChunks,
    },
    engagement: {
      totalViews: totalViews,
    },
  });
});

// ==================== HEALTH CHECK ====================

app.get('/', (req, res) => {
  res.json({
    service: 'MainStrym Backend API',
    status: 'running',
    version: '1.0.0',
    endpoints: {
      nodes: '/api/nodes',
      videos: '/api/videos',
      stats: '/api/stats',
    },
  });
});

// Start server
app.listen(PORT, () => {
  console.log(`🚀 MainStrym Backend running on port ${PORT}`);
  console.log(`📡 API available at http://localhost:${PORT}`);
});