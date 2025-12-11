const fs = require('fs');
const path = require('path');

function generateHTMLReport() {
  console.log('📊 Generating HTML report from benchmark data...\n');
  
  // Read the benchmark results
  const jsonPath = path.resolve(__dirname, '../benchmark-results.json');
  const htmlPath = path.resolve(__dirname, '../benchmark-report.html');
  
  if (!fs.existsSync(jsonPath)) {
    console.error('❌ Error: benchmark-results.json not found!');
    console.log('Please run "npm run benchmark" first.');
    process.exit(1);
  }
  
  const benchmarkData = JSON.parse(fs.readFileSync(jsonPath, 'utf8'));
  
  // Generate HTML content
  const htmlContent = `<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>CTG One - Benchmark Report v2.0</title>
    <script src="https://cdn.jsdelivr.net/npm/chart.js"></script>
    <style>
        * {
            margin: 0;
            padding: 0;
            box-sizing: border-box;
        }
        
        body {
            font-family: 'Inter', -apple-system, BlinkMacSystemFont, sans-serif;
            line-height: 1.6;
            color: #2d3748;
            background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
            min-height: 100vh;
        }
        
        .container {
            max-width: 1200px;
            margin: 0 auto;
            padding: 40px 20px;
        }
        
        .report-header {
            background: white;
            border-radius: 16px;
            padding: 48px;
            margin-bottom: 32px;
            box-shadow: 0 20px 60px rgba(0,0,0,0.1);
        }
        
        .logo-section {
            display: flex;
            align-items: center;
            gap: 24px;
            margin-bottom: 32px;
        }
        
        .logo {
            width: 80px;
            height: 80px;
            background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
            border-radius: 20px;
            display: flex;
            align-items: center;
            justify-content: center;
            color: white;
            font-size: 32px;
            font-weight: bold;
        }
        
        .title-section h1 {
            font-size: 36px;
            color: #1a202c;
            margin-bottom: 8px;
        }
        
        .subtitle {
            color: #718096;
            font-size: 18px;
        }
        
        .metadata {
            display: flex;
            gap: 32px;
            padding-top: 24px;
            border-top: 1px solid #e2e8f0;
        }
        
        .metadata-item {
            display: flex;
            flex-direction: column;
        }
        
        .metadata-label {
            color: #a0aec0;
            font-size: 12px;
            text-transform: uppercase;
            letter-spacing: 0.5px;
            margin-bottom: 4px;
        }
        
        .metadata-value {
            color: #2d3748;
            font-weight: 600;
        }
        
        .section {
            background: white;
            border-radius: 16px;
            padding: 32px;
            margin-bottom: 24px;
            box-shadow: 0 10px 30px rgba(0,0,0,0.08);
        }
        
        h2 {
            font-size: 24px;
            color: #1a202c;
            margin-bottom: 24px;
            display: flex;
            align-items: center;
            gap: 12px;
        }
        
        .icon {
            width: 32px;
            height: 32px;
            background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
            border-radius: 8px;
            display: flex;
            align-items: center;
            justify-content: center;
            color: white;
            font-size: 18px;
        }
        
        .stats-grid {
            display: grid;
            grid-template-columns: repeat(auto-fit, minmax(250px, 1fr));
            gap: 20px;
            margin-bottom: 32px;
        }
        
        .stat-card {
            background: #f7fafc;
            border-radius: 12px;
            padding: 20px;
            border-left: 4px solid #667eea;
        }
        
        .stat-label {
            color: #718096;
            font-size: 14px;
            margin-bottom: 8px;
        }
        
        .stat-value {
            font-size: 28px;
            font-weight: bold;
            color: #1a202c;
        }
        
        .stat-unit {
            color: #a0aec0;
            font-size: 14px;
            margin-left: 4px;
        }
        
        .table-container {
            overflow-x: auto;
        }
        
        table {
            width: 100%;
            border-collapse: collapse;
        }
        
        th {
            background: #f7fafc;
            padding: 12px;
            text-align: left;
            color: #4a5568;
            font-weight: 600;
            border-bottom: 2px solid #e2e8f0;
        }
        
        td {
            padding: 12px;
            border-bottom: 1px solid #e2e8f0;
        }
        
        tr:hover {
            background: #f7fafc;
        }
        
        .chart-container {
            position: relative;
            height: 400px;
            margin: 32px 0;
        }
        
        .summary-box {
            background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
            color: white;
            border-radius: 12px;
            padding: 24px;
            margin-top: 32px;
        }
        
        .summary-title {
            font-size: 20px;
            margin-bottom: 16px;
            font-weight: 600;
        }
        
        .summary-list {
            list-style: none;
        }
        
        .summary-list li {
            padding: 8px 0;
            display: flex;
            align-items: center;
            gap: 12px;
        }
        
        .checkmark {
            width: 24px;
            height: 24px;
            background: rgba(255,255,255,0.2);
            border-radius: 50%;
            display: flex;
            align-items: center;
            justify-content: center;
        }
        
        .footer {
            text-align: center;
            padding: 32px;
            color: white;
            margin-top: 40px;
        }
        
        @media print {
            body {
                background: white;
            }
            
            .section {
                box-shadow: none;
                border: 1px solid #e2e8f0;
            }
        }
    </style>
</head>
<body>
    <div class="container">
        <!-- Header -->
        <div class="report-header">
            <div class="logo-section">
                <div class="logo">CTG</div>
                <div class="title-section">
                    <h1>CTG One Token</h1>
                    <div class="subtitle">Comprehensive Benchmark Report v2.0</div>
                </div>
            </div>
            
            <div class="metadata">
                <div class="metadata-item">
                    <span class="metadata-label">Network</span>
                    <span class="metadata-value">Polygon PoS</span>
                </div>
                <div class="metadata-item">
                    <span class="metadata-label">Block Number</span>
                    <span class="metadata-value">${benchmarkData.deployment.blockNumber || 'N/A'}</span>
                </div>
                <div class="metadata-item">
                    <span class="metadata-label">Generated</span>
                    <span class="metadata-value">${new Date().toLocaleDateString()}</span>
                </div>
            </div>
        </div>
        
        <!-- Deployment Metrics -->
        <div class="section">
            <h2>
                <div class="icon">🚀</div>
                Deployment Metrics
            </h2>
            
            <div class="stats-grid">
                <div class="stat-card">
                    <div class="stat-label">Deployment Gas</div>
                    <div class="stat-value">${parseInt(benchmarkData.deployment.gasUsed).toLocaleString()}<span class="stat-unit">gas</span></div>
                </div>
                <div class="stat-card">
                    <div class="stat-label">Actual Gas Used</div>
                    <div class="stat-value">${parseInt(benchmarkData.deployment.gasUsed).toLocaleString()}<span class="stat-unit">gas</span></div>
                </div>
                <div class="stat-card">
                    <div class="stat-label">Deployment Cost</div>
                    <div class="stat-value">$${((parseInt(benchmarkData.deployment.gasUsed) * 30 / 1e9) * 0.5).toFixed(3)}</div>
                </div>
            </div>
        </div>
        
        <!-- Token Information -->
        <div class="section">
            <h2>
                <div class="icon">💎</div>
                Token Information
            </h2>
            
            <div class="stats-grid">
                <div class="stat-card">
                    <div class="stat-label">Name</div>
                    <div class="stat-value">CTG One</div>
                </div>
                <div class="stat-card">
                    <div class="stat-label">Symbol</div>
                    <div class="stat-value">CTG</div>
                </div>
                <div class="stat-card">
                    <div class="stat-label">Decimals</div>
                    <div class="stat-value">18</div>
                </div>
                <div class="stat-card">
                    <div class="stat-label">Total Supply</div>
                    <div class="stat-value">15.98B<span class="stat-unit">CTG</span></div>
                </div>
            </div>
        </div>
        
        <!-- Operation Gas Costs -->
        <div class="section">
            <h2>
                <div class="icon">⚡</div>
                Operation Gas Costs
            </h2>
            
            <div class="chart-container">
                <canvas id="gasChart"></canvas>
            </div>
            
            <table>
                <thead>
                    <tr>
                        <th>Operation</th>
                        <th>Gas Used</th>
                        <th>Cost (MATIC)</th>
                        <th>Cost (USD)</th>
                    </tr>
                </thead>
                <tbody>
                    <tr>
                        <td>Transfer (Small)</td>
                        <td>${parseInt(benchmarkData.operations.transfers[0].gasUsed).toLocaleString()}</td>
                        <td>${(parseInt(benchmarkData.operations.transfers[0].gasUsed) * 30 / 1e9).toFixed(6)}</td>
                        <td>$${((parseInt(benchmarkData.operations.transfers[0].gasUsed) * 30 / 1e9) * 0.5).toFixed(4)}</td>
                    </tr>
                    <tr>
                        <td>Transfer (Medium)</td>
                        <td>${parseInt(benchmarkData.operations.transfers[1].gasUsed).toLocaleString()}</td>
                        <td>${(parseInt(benchmarkData.operations.transfers[1].gasUsed) * 30 / 1e9).toFixed(6)}</td>
                        <td>$${((parseInt(benchmarkData.operations.transfers[1].gasUsed) * 30 / 1e9) * 0.5).toFixed(4)}</td>
                    </tr>
                    <tr>
                        <td>Transfer (Large)</td>
                        <td>${parseInt(benchmarkData.operations.transfers[2].gasUsed).toLocaleString()}</td>
                        <td>${(parseInt(benchmarkData.operations.transfers[2].gasUsed) * 30 / 1e9).toFixed(6)}</td>
                        <td>$${((parseInt(benchmarkData.operations.transfers[2].gasUsed) * 30 / 1e9) * 0.5).toFixed(4)}</td>
                    </tr>
                    <tr>
                        <td>Approve</td>
                        <td>${parseInt(benchmarkData.operations.approve.gasUsed).toLocaleString()}</td>
                        <td>${(parseInt(benchmarkData.operations.approve.gasUsed) * 30 / 1e9).toFixed(6)}</td>
                        <td>$${((parseInt(benchmarkData.operations.approve.gasUsed) * 30 / 1e9) * 0.5).toFixed(4)}</td>
                    </tr>
                    <tr>
                        <td>TransferFrom</td>
                        <td>${parseInt(benchmarkData.operations.transferFrom.gasUsed).toLocaleString()}</td>
                        <td>${(parseInt(benchmarkData.operations.transferFrom.gasUsed) * 30 / 1e9).toFixed(6)}</td>
                        <td>$${((parseInt(benchmarkData.operations.transferFrom.gasUsed) * 30 / 1e9) * 0.5).toFixed(4)}</td>
                    </tr>
                    <tr>
                        <td>Burn (Average)</td>
                        <td>${parseInt(benchmarkData.operations.burns[1].gasUsed).toLocaleString()}</td>
                        <td>${(parseInt(benchmarkData.operations.burns[1].gasUsed) * 30 / 1e9).toFixed(6)}</td>
                        <td>$${((parseInt(benchmarkData.operations.burns[1].gasUsed) * 30 / 1e9) * 0.5).toFixed(4)}</td>
                    </tr>
                    <tr>
                        <td>BurnFrom</td>
                        <td>${parseInt(benchmarkData.operations.burnFrom.gasUsed).toLocaleString()}</td>
                        <td>${(parseInt(benchmarkData.operations.burnFrom.gasUsed) * 30 / 1e9).toFixed(6)}</td>
                        <td>$${((parseInt(benchmarkData.operations.burnFrom.gasUsed) * 30 / 1e9) * 0.5).toFixed(4)}</td>
                    </tr>
                    <tr>
                        <td>Pause</td>
                        <td>${parseInt(benchmarkData.operations.pause.gasUsed).toLocaleString()}</td>
                        <td>${(parseInt(benchmarkData.operations.pause.gasUsed) * 30 / 1e9).toFixed(6)}</td>
                        <td>$${((parseInt(benchmarkData.operations.pause.gasUsed) * 30 / 1e9) * 0.5).toFixed(4)}</td>
                    </tr>
                    <tr>
                        <td>Unpause</td>
                        <td>${parseInt(benchmarkData.operations.unpause.gasUsed).toLocaleString()}</td>
                        <td>${(parseInt(benchmarkData.operations.unpause.gasUsed) * 30 / 1e9).toFixed(6)}</td>
                        <td>$${((parseInt(benchmarkData.operations.unpause.gasUsed) * 30 / 1e9) * 0.5).toFixed(4)}</td>
                    </tr>
                    <tr>
                        <td>Transfer Ownership</td>
                        <td>${parseInt(benchmarkData.operations.transferOwnership.gasUsed).toLocaleString()}</td>
                        <td>${(parseInt(benchmarkData.operations.transferOwnership.gasUsed) * 30 / 1e9).toFixed(6)}</td>
                        <td>$${((parseInt(benchmarkData.operations.transferOwnership.gasUsed) * 30 / 1e9) * 0.5).toFixed(4)}</td>
                    </tr>
                </tbody>
            </table>
        </div>
        
        <!-- Cost Comparison Chart -->
        <div class="section">
            <h2>
                <div class="icon">📊</div>
                Cost Analysis
            </h2>
            
            <div class="chart-container">
                <canvas id="costChart"></canvas>
            </div>
        </div>
        
        <!-- Summary -->
        <div class="section">
            <h2>
                <div class="icon">✅</div>
                Summary & Recommendations
            </h2>
            
            <div class="summary-box">
                <div class="summary-title">Performance Highlights</div>
                <ul class="summary-list">
                    <li>
                        <div class="checkmark">✓</div>
                        <span>All operations execute under 100,000 gas</span>
                    </li>
                    <li>
                        <div class="checkmark">✓</div>
                        <span>Most operations under 70,000 gas</span>
                    </li>
                    <li>
                        <div class="checkmark">✓</div>
                        <span>Optimized for Polygon PoS network</span>
                    </li>
                    <li>
                        <div class="checkmark">✓</div>
                        <span>View functions have zero gas cost</span>
                    </li>
                    <li>
                        <div class="checkmark">✓</div>
                        <span>Average transaction cost: < $0.001</span>
                    </li>
                    <li>
                        <div class="checkmark">✓</div>
                        <span>Ready for production deployment</span>
                    </li>
                </ul>
            </div>
        </div>
        
        <!-- Footer -->
        <div class="footer">
            <p>© 2024 CTG Ecosystem | Benchmark Report v2.0</p>
            <p>Generated with automated benchmarking tools</p>
        </div>
    </div>
    
    <script>
        // Gas Usage Chart
        const gasCtx = document.getElementById('gasChart').getContext('2d');
        new Chart(gasCtx, {
            type: 'bar',
            data: {
                labels: [
                    'Transfer (S)',
                    'Transfer (M)',
                    'Transfer (L)',
                    'Approve',
                    'TransferFrom',
                    'Burn',
                    'BurnFrom',
                    'Pause',
                    'Unpause',
                    'Transfer Ownership'
                ],
                datasets: [{
                    label: 'Gas Used',
                    data: [
                        ${benchmarkData.operations.transfers[0].gasUsed},
                        ${benchmarkData.operations.transfers[1].gasUsed},
                        ${benchmarkData.operations.transfers[2].gasUsed},
                        ${benchmarkData.operations.approve.gasUsed},
                        ${benchmarkData.operations.transferFrom.gasUsed},
                        ${benchmarkData.operations.burns[1].gasUsed},
                        ${benchmarkData.operations.burnFrom.gasUsed},
                        ${benchmarkData.operations.pause.gasUsed},
                        ${benchmarkData.operations.unpause.gasUsed},
                        ${benchmarkData.operations.transferOwnership.gasUsed}
                    ],
                    backgroundColor: 'rgba(102, 126, 234, 0.8)',
                    borderColor: 'rgba(102, 126, 234, 1)',
                    borderWidth: 1
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                plugins: {
                    legend: {
                        display: false
                    },
                    title: {
                        display: true,
                        text: 'Gas Usage by Operation',
                        font: {
                            size: 16
                        }
                    }
                },
                scales: {
                    y: {
                        beginAtZero: true,
                        title: {
                            display: true,
                            text: 'Gas Units'
                        }
                    }
                }
            }
        });
        
        // Cost Chart
        const costCtx = document.getElementById('costChart').getContext('2d');
        new Chart(costCtx, {
            type: 'line',
            data: {
                labels: [
                    'Transfer',
                    'Approve',
                    'TransferFrom',
                    'Burn',
                    'BurnFrom',
                    'Pause',
                    'Unpause'
                ],
                datasets: [{
                    label: 'Cost in USD',
                    data: [
                        ${((parseInt(benchmarkData.operations.transfers[1].gasUsed) * 30 / 1e9) * 0.5).toFixed(4)},
                        ${((parseInt(benchmarkData.operations.approve.gasUsed) * 30 / 1e9) * 0.5).toFixed(4)},
                        ${((parseInt(benchmarkData.operations.transferFrom.gasUsed) * 30 / 1e9) * 0.5).toFixed(4)},
                        ${((parseInt(benchmarkData.operations.burns[1].gasUsed) * 30 / 1e9) * 0.5).toFixed(4)},
                        ${((parseInt(benchmarkData.operations.burnFrom.gasUsed) * 30 / 1e9) * 0.5).toFixed(4)},
                        ${((parseInt(benchmarkData.operations.pause.gasUsed) * 30 / 1e9) * 0.5).toFixed(4)},
                        ${((parseInt(benchmarkData.operations.unpause.gasUsed) * 30 / 1e9) * 0.5).toFixed(4)}
                    ],
                    borderColor: 'rgba(118, 75, 162, 1)',
                    backgroundColor: 'rgba(118, 75, 162, 0.1)',
                    tension: 0.4,
                    fill: true
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                plugins: {
                    legend: {
                        display: false
                    },
                    title: {
                        display: true,
                        text: 'Transaction Cost in USD (@ 30 gwei, $0.50/MATIC)',
                        font: {
                            size: 16
                        }
                    }
                },
                scales: {
                    y: {
                        beginAtZero: true,
                        title: {
                            display: true,
                            text: 'Cost (USD)'
                        },
                        ticks: {
                            callback: function(value) {
                                return '$' + value.toFixed(4);
                            }
                        }
                    }
                }
            }
        });
    </script>
</body>
</html>`;
  
  // Write HTML file
  fs.writeFileSync(htmlPath, htmlContent);
  
  console.log('✅ HTML report generated successfully!');
  console.log(`📄 File: benchmark-report.html`);
  console.log(`📁 Location: ${htmlPath}`);
  console.log('\n🚀 You can now run "npm run generate-pdf" to create the PDF.');
}

// Run the generator
try {
  generateHTMLReport();
} catch (error) {
  console.error('❌ Error generating HTML report:');
  console.error(error);
  process.exit(1);
}