const fs = require('fs');
const path = require('path');
const { chromium } = require('playwright');

// HTML content for the professional report
const htmlContent = `
<!DOCTYPE html>
<html lang="es">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>CTG One - Informe de Estado del Proyecto</title>
    <style>
        @import url('https://fonts.googleapis.com/css2?family=Playfair+Display:wght@700&family=Inter:wght@300;400;500;600;700&display=swap');
        
        * {
            margin: 0;
            padding: 0;
            box-sizing: border-box;
        }
        
        body {
            font-family: 'Inter', sans-serif;
            color: #1a1a1a;
            line-height: 1.6;
            background: #ffffff;
        }
        
        .page {
            width: 210mm;
            min-height: 297mm;
            padding: 20mm 25mm;
            margin: 0 auto;
            background: white;
            position: relative;
            page-break-after: always;
        }
        
        /* Header with Logo and Branding */
        .header {
            display: flex;
            justify-content: space-between;
            align-items: center;
            padding-bottom: 30px;
            border-bottom: 3px solid #d4af37;
            margin-bottom: 40px;
        }
        
        .logo-section {
            display: flex;
            align-items: center;
            gap: 20px;
        }
        
        .logo {
            width: 80px;
            height: 80px;
            background: linear-gradient(135deg, #1a1a1a 0%, #2a2a2a 100%);
            border-radius: 12px;
            display: flex;
            align-items: center;
            justify-content: center;
            box-shadow: 0 4px 12px rgba(0,0,0,0.1);
            position: relative;
            overflow: hidden;
        }
        
        .logo::before {
            content: '';
            position: absolute;
            top: -50%;
            left: -50%;
            width: 200%;
            height: 200%;
            background: linear-gradient(45deg, transparent, #d4af37, transparent);
            transform: rotate(45deg);
            animation: shimmer 3s infinite;
        }
        
        @keyframes shimmer {
            0% { transform: translateX(-100%) translateY(-100%) rotate(45deg); }
            100% { transform: translateX(100%) translateY(100%) rotate(45deg); }
        }
        
        .logo-text {
            font-family: 'Playfair Display', serif;
            font-size: 42px;
            font-weight: 700;
            color: #d4af37;
            text-shadow: 2px 2px 4px rgba(0,0,0,0.2);
            z-index: 1;
            position: relative;
        }
        
        .company-info {
            text-align: right;
        }
        
        .company-name {
            font-family: 'Playfair Display', serif;
            font-size: 28px;
            font-weight: 700;
            color: #1a1a1a;
            margin-bottom: 5px;
        }
        
        .tagline {
            color: #d4af37;
            font-size: 14px;
            font-weight: 500;
            letter-spacing: 1px;
        }
        
        .website {
            color: #666;
            font-size: 14px;
            margin-top: 5px;
        }
        
        .website a {
            color: #d4af37;
            text-decoration: none;
            font-weight: 600;
        }
        
        /* Title Section */
        .title-section {
            text-align: center;
            margin-bottom: 50px;
            padding: 30px;
            background: linear-gradient(135deg, #1a1a1a 0%, #2a2a2a 100%);
            border-radius: 12px;
            position: relative;
            overflow: hidden;
        }
        
        .title-section::after {
            content: '';
            position: absolute;
            top: 0;
            left: 0;
            right: 0;
            bottom: 0;
            background: linear-gradient(45deg, transparent 30%, rgba(212, 175, 55, 0.1) 50%, transparent 70%);
            animation: sweep 3s infinite;
        }
        
        @keyframes sweep {
            0% { transform: translateX(-100%); }
            100% { transform: translateX(100%); }
        }
        
        .report-title {
            font-family: 'Playfair Display', serif;
            font-size: 36px;
            color: #ffffff;
            margin-bottom: 10px;
            position: relative;
            z-index: 1;
        }
        
        .report-subtitle {
            color: #d4af37;
            font-size: 18px;
            font-weight: 300;
            position: relative;
            z-index: 1;
        }
        
        .report-date {
            color: rgba(255, 255, 255, 0.7);
            font-size: 14px;
            margin-top: 15px;
            position: relative;
            z-index: 1;
        }
        
        /* Executive Summary */
        .executive-summary {
            background: linear-gradient(135deg, #f8f8f8 0%, #ffffff 100%);
            padding: 30px;
            border-radius: 12px;
            border-left: 4px solid #d4af37;
            margin-bottom: 40px;
        }
        
        .summary-title {
            font-family: 'Playfair Display', serif;
            font-size: 24px;
            color: #1a1a1a;
            margin-bottom: 20px;
            display: flex;
            align-items: center;
            gap: 10px;
        }
        
        .gold-accent {
            color: #d4af37;
        }
        
        .summary-grid {
            display: grid;
            grid-template-columns: repeat(3, 1fr);
            gap: 20px;
            margin-top: 20px;
        }
        
        .metric-card {
            background: white;
            padding: 20px;
            border-radius: 8px;
            box-shadow: 0 2px 8px rgba(0,0,0,0.08);
            text-align: center;
            transition: all 0.3s ease;
        }
        
        .metric-card:hover {
            transform: translateY(-5px);
            box-shadow: 0 4px 16px rgba(212, 175, 55, 0.2);
        }
        
        .metric-value {
            font-size: 32px;
            font-weight: 700;
            color: #d4af37;
            margin-bottom: 5px;
        }
        
        .metric-label {
            color: #666;
            font-size: 12px;
            text-transform: uppercase;
            letter-spacing: 1px;
        }
        
        /* Section Styles */
        .section {
            margin-bottom: 40px;
        }
        
        .section-title {
            font-family: 'Playfair Display', serif;
            font-size: 28px;
            color: #1a1a1a;
            margin-bottom: 20px;
            padding-bottom: 10px;
            border-bottom: 2px solid #d4af37;
            display: flex;
            align-items: center;
            gap: 10px;
        }
        
        .section-icon {
            width: 32px;
            height: 32px;
            background: #d4af37;
            border-radius: 50%;
            display: flex;
            align-items: center;
            justify-content: center;
            color: white;
            font-size: 18px;
        }
        
        /* Status Cards */
        .status-grid {
            display: grid;
            grid-template-columns: repeat(2, 1fr);
            gap: 20px;
            margin-top: 20px;
        }
        
        .status-card {
            background: white;
            border: 1px solid #e0e0e0;
            border-radius: 8px;
            padding: 20px;
            transition: all 0.3s ease;
        }
        
        .status-card:hover {
            border-color: #d4af37;
            box-shadow: 0 4px 12px rgba(212, 175, 55, 0.15);
        }
        
        .status-header {
            display: flex;
            justify-content: space-between;
            align-items: center;
            margin-bottom: 15px;
        }
        
        .status-title {
            font-size: 18px;
            font-weight: 600;
            color: #1a1a1a;
        }
        
        .status-badge {
            padding: 4px 12px;
            border-radius: 20px;
            font-size: 12px;
            font-weight: 600;
            text-transform: uppercase;
        }
        
        .badge-complete {
            background: linear-gradient(135deg, #4caf50, #45a049);
            color: white;
        }
        
        .badge-progress {
            background: linear-gradient(135deg, #d4af37, #b8941f);
            color: white;
        }
        
        .badge-pending {
            background: linear-gradient(135deg, #666, #555);
            color: white;
        }
        
        /* Progress Bars */
        .progress-bar {
            background: #f0f0f0;
            border-radius: 10px;
            height: 10px;
            overflow: hidden;
            margin-top: 10px;
        }
        
        .progress-fill {
            height: 100%;
            background: linear-gradient(90deg, #d4af37, #f4d03f);
            border-radius: 10px;
            transition: width 1s ease;
            position: relative;
            overflow: hidden;
        }
        
        .progress-fill::after {
            content: '';
            position: absolute;
            top: 0;
            left: 0;
            bottom: 0;
            right: 0;
            background: linear-gradient(90deg, transparent, rgba(255,255,255,0.3), transparent);
            animation: shimmer-progress 2s infinite;
        }
        
        @keyframes shimmer-progress {
            0% { transform: translateX(-100%); }
            100% { transform: translateX(100%); }
        }
        
        /* Technical Metrics */
        .metrics-grid {
            display: grid;
            grid-template-columns: repeat(4, 1fr);
            gap: 15px;
            margin-top: 20px;
        }
        
        .metric-item {
            background: linear-gradient(135deg, #1a1a1a, #2a2a2a);
            padding: 15px;
            border-radius: 8px;
            text-align: center;
            position: relative;
            overflow: hidden;
        }
        
        .metric-item::before {
            content: '';
            position: absolute;
            top: 0;
            left: 0;
            width: 100%;
            height: 2px;
            background: #d4af37;
        }
        
        .metric-item-value {
            color: #d4af37;
            font-size: 24px;
            font-weight: 700;
            margin-bottom: 5px;
        }
        
        .metric-item-label {
            color: rgba(255,255,255,0.8);
            font-size: 11px;
            text-transform: uppercase;
            letter-spacing: 0.5px;
        }
        
        /* Tables */
        .data-table {
            width: 100%;
            border-collapse: collapse;
            margin-top: 20px;
            background: white;
            border-radius: 8px;
            overflow: hidden;
            box-shadow: 0 2px 8px rgba(0,0,0,0.08);
        }
        
        .data-table th {
            background: linear-gradient(135deg, #1a1a1a, #2a2a2a);
            color: #d4af37;
            padding: 15px;
            text-align: left;
            font-weight: 600;
            text-transform: uppercase;
            font-size: 12px;
            letter-spacing: 1px;
        }
        
        .data-table td {
            padding: 12px 15px;
            border-bottom: 1px solid #f0f0f0;
            color: #333;
        }
        
        .data-table tr:hover {
            background: #f8f8f8;
        }
        
        /* Footer */
        .footer {
            margin-top: 60px;
            padding-top: 30px;
            border-top: 2px solid #d4af37;
            text-align: center;
            color: #666;
        }
        
        .footer-logo {
            width: 50px;
            height: 50px;
            margin: 0 auto 20px;
            background: #1a1a1a;
            border-radius: 8px;
            display: flex;
            align-items: center;
            justify-content: center;
        }
        
        .footer-logo-text {
            color: #d4af37;
            font-family: 'Playfair Display', serif;
            font-size: 24px;
            font-weight: 700;
        }
        
        .confidential {
            margin-top: 20px;
            padding: 10px;
            background: #f8f8f8;
            border-radius: 8px;
            font-size: 11px;
            color: #999;
            text-transform: uppercase;
            letter-spacing: 1px;
        }
        
        /* Checkmarks and Icons */
        .check {
            color: #4caf50;
            font-weight: bold;
        }
        
        .warning {
            color: #d4af37;
            font-weight: bold;
        }
        
        .error {
            color: #f44336;
            font-weight: bold;
        }
        
        /* Investment Section */
        .investment-highlight {
            background: linear-gradient(135deg, #d4af37, #f4d03f);
            color: #1a1a1a;
            padding: 30px;
            border-radius: 12px;
            margin: 30px 0;
            position: relative;
            overflow: hidden;
        }
        
        .investment-highlight::after {
            content: '';
            position: absolute;
            top: -50%;
            right: -50%;
            width: 200%;
            height: 200%;
            background: radial-gradient(circle, rgba(255,255,255,0.2) 0%, transparent 70%);
            animation: pulse 3s infinite;
        }
        
        @keyframes pulse {
            0%, 100% { transform: scale(0.8); opacity: 0; }
            50% { transform: scale(1.2); opacity: 1; }
        }
        
        .investment-title {
            font-family: 'Playfair Display', serif;
            font-size: 28px;
            margin-bottom: 20px;
            position: relative;
            z-index: 1;
        }
        
        .investment-amount {
            font-size: 48px;
            font-weight: 700;
            margin-bottom: 10px;
            position: relative;
            z-index: 1;
        }
        
        .investment-roi {
            font-size: 20px;
            opacity: 0.9;
            position: relative;
            z-index: 1;
        }
        
        /* Timeline */
        .timeline {
            position: relative;
            padding: 20px 0;
            margin-top: 30px;
        }
        
        .timeline::before {
            content: '';
            position: absolute;
            left: 50px;
            top: 0;
            bottom: 0;
            width: 2px;
            background: #d4af37;
        }
        
        .timeline-item {
            position: relative;
            padding-left: 80px;
            margin-bottom: 30px;
        }
        
        .timeline-dot {
            position: absolute;
            left: 42px;
            top: 0;
            width: 18px;
            height: 18px;
            border-radius: 50%;
            background: #d4af37;
            border: 3px solid white;
            box-shadow: 0 2px 8px rgba(212, 175, 55, 0.3);
        }
        
        .timeline-date {
            color: #d4af37;
            font-weight: 600;
            font-size: 14px;
            margin-bottom: 5px;
        }
        
        .timeline-title {
            color: #1a1a1a;
            font-size: 18px;
            font-weight: 600;
            margin-bottom: 5px;
        }
        
        .timeline-description {
            color: #666;
            font-size: 14px;
        }
        
        @media print {
            .page {
                page-break-after: always;
            }
        }
    </style>
</head>
<body>
    <div class="page">
        <!-- Header -->
        <div class="header">
            <div class="logo-section">
                <div class="logo">
                    <span class="logo-text">CTG</span>
                </div>
                <div>
                    <div class="company-name">CTG One Token</div>
                    <div class="tagline">BUILDING THE FUTURE OF PAYMENTS</div>
                </div>
            </div>
            <div class="company-info">
                <div class="website">
                    <a href="https://ctgone.com">www.ctgone.com</a>
                </div>
                <div style="color: #999; font-size: 12px; margin-top: 5px;">
                    Blockchain • DeFi • Hospitality
                </div>
            </div>
        </div>
        
        <!-- Title Section -->
        <div class="title-section">
            <h1 class="report-title">Informe de Estado del Proyecto</h1>
            <p class="report-subtitle">Análisis Completo del Desarrollo y Optimización</p>
            <p class="report-date">29 de Noviembre, 2025</p>
        </div>
        
        <!-- Executive Summary -->
        <div class="executive-summary">
            <h2 class="summary-title">
                <span class="section-icon">📊</span>
                Resumen Ejecutivo
            </h2>
            <p style="color: #666; line-height: 1.8; margin-bottom: 20px;">
                El proyecto <strong>CTG One Token</strong> se encuentra en un estado de desarrollo 
                <span class="gold-accent">excepcional</span>, con un <strong>92% de completitud total</strong> 
                y todos los sistemas críticos operativos. Tras las últimas optimizaciones, hemos alcanzado 
                el <strong>100% de éxito en las pruebas automatizadas</strong> y una reducción del 
                <strong>40% en costos de gas</strong>.
            </p>
            
            <div class="summary-grid">
                <div class="metric-card">
                    <div class="metric-value">92%</div>
                    <div class="metric-label">Proyecto Completado</div>
                </div>
                <div class="metric-card">
                    <div class="metric-value">100%</div>
                    <div class="metric-label">Tests Pasando</div>
                </div>
                <div class="metric-card">
                    <div class="metric-value">40%</div>
                    <div class="metric-label">Reducción de Gas</div>
                </div>
            </div>
        </div>
        
        <!-- Technical Status -->
        <div class="section">
            <h2 class="section-title">
                <span class="section-icon">⚙️</span>
                Estado Técnico del Proyecto
            </h2>
            
            <div class="status-grid">
                <div class="status-card">
                    <div class="status-header">
                        <span class="status-title">Smart Contracts</span>
                        <span class="status-badge badge-complete">Completo</span>
                    </div>
                    <p style="color: #666; font-size: 14px; margin-bottom: 10px;">
                        6 contratos optimizados y compilando exitosamente
                    </p>
                    <div class="progress-bar">
                        <div class="progress-fill" style="width: 100%"></div>
                    </div>
                </div>
                
                <div class="status-card">
                    <div class="status-header">
                        <span class="status-title">Testing Suite</span>
                        <span class="status-badge badge-complete">Completo</span>
                    </div>
                    <p style="color: #666; font-size: 14px; margin-bottom: 10px;">
                        92 pruebas automatizadas con 100% de éxito
                    </p>
                    <div class="progress-bar">
                        <div class="progress-fill" style="width: 100%"></div>
                    </div>
                </div>
                
                <div class="status-card">
                    <div class="status-header">
                        <span class="status-title">Optimización de Gas</span>
                        <span class="status-badge badge-complete">Completo</span>
                    </div>
                    <p style="color: #666; font-size: 14px; margin-bottom: 10px;">
                        Storage packing y assembly optimization implementados
                    </p>
                    <div class="progress-bar">
                        <div class="progress-fill" style="width: 100%"></div>
                    </div>
                </div>
                
                <div class="status-card">
                    <div class="status-header">
                        <span class="status-title">Deployment Testnet</span>
                        <span class="status-badge badge-complete">Completo</span>
                    </div>
                    <p style="color: #666; font-size: 14px; margin-bottom: 10px;">
                        Desplegado en Polygon Amoy Testnet
                    </p>
                    <div class="progress-bar">
                        <div class="progress-fill" style="width: 100%"></div>
                    </div>
                </div>
            </div>
        </div>
        
        <!-- Technical Metrics -->
        <div class="section">
            <h2 class="section-title">
                <span class="section-icon">📈</span>
                Métricas Técnicas Clave
            </h2>
            
            <div class="metrics-grid">
                <div class="metric-item">
                    <div class="metric-item-value">36,738</div>
                    <div class="metric-item-label">Gas por Transfer</div>
                </div>
                <div class="metric-item">
                    <div class="metric-item-value">92</div>
                    <div class="metric-item-label">Tests Totales</div>
                </div>
                <div class="metric-item">
                    <div class="metric-item-value">6</div>
                    <div class="metric-item-label">Contratos</div>
                </div>
                <div class="metric-item">
                    <div class="metric-item-value">100%</div>
                    <div class="metric-item-label">Coverage</div>
                </div>
            </div>
        </div>
    </div>
    
    <!-- Page 2 -->
    <div class="page">
        <!-- Contract Details -->
        <div class="section">
            <h2 class="section-title">
                <span class="section-icon">📄</span>
                Contratos Inteligentes Implementados
            </h2>
            
            <table class="data-table">
                <thead>
                    <tr>
                        <th>Contrato</th>
                        <th>Tamaño (KB)</th>
                        <th>Estado</th>
                        <th>Características</th>
                    </tr>
                </thead>
                <tbody>
                    <tr>
                        <td><strong>CTGOne.sol</strong></td>
                        <td>6.5 KB</td>
                        <td><span class="check">✅</span> Operativo</td>
                        <td>Token base ERC-20, pausable, burnable</td>
                    </tr>
                    <tr>
                        <td><strong>CTGOneV3.sol</strong></td>
                        <td>12.2 KB</td>
                        <td><span class="check">✅</span> Operativo</td>
                        <td>Vesting, fees, anti-whale, blacklist</td>
                    </tr>
                    <tr>
                        <td><strong>CTGOneV3Optimized.sol</strong></td>
                        <td>12.1 KB</td>
                        <td><span class="check">✅</span> Operativo</td>
                        <td>Ultra-optimizado con assembly y storage packing</td>
                    </tr>
                    <tr>
                        <td><strong>CTGStaking.sol</strong></td>
                        <td>7.6 KB</td>
                        <td><span class="check">✅</span> Operativo</td>
                        <td>Staking con APY dinámico y auto-compounding</td>
                    </tr>
                    <tr>
                        <td><strong>CTGOneGovernance.sol</strong></td>
                        <td>6.5 KB</td>
                        <td><span class="check">✅</span> Operativo</td>
                        <td>Sistema de governance descentralizado</td>
                    </tr>
                    <tr>
                        <td><strong>CTGOneV3Invariants.sol</strong></td>
                        <td>3.1 KB</td>
                        <td><span class="check">✅</span> Operativo</td>
                        <td>Tests de invariantes y validación</td>
                    </tr>
                </tbody>
            </table>
        </div>
        
        <!-- Investment Highlight -->
        <div class="investment-highlight">
            <h2 class="investment-title">Inversión Requerida para Lanzamiento</h2>
            <div class="investment-amount">$183,500 USD</div>
            <div class="investment-roi">ROI Proyectado: 1,567% - 5,233% en 3 años</div>
        </div>
        
        <!-- Timeline -->
        <div class="section">
            <h2 class="section-title">
                <span class="section-icon">🗓️</span>
                Cronograma hacia Mainnet
            </h2>
            
            <div class="timeline">
                <div class="timeline-item">
                    <div class="timeline-dot"></div>
                    <div class="timeline-date">Semanas 1-2</div>
                    <div class="timeline-title">Pre-Auditoría</div>
                    <div class="timeline-description">
                        Preparación de documentación y últimas optimizaciones
                    </div>
                </div>
                
                <div class="timeline-item">
                    <div class="timeline-dot"></div>
                    <div class="timeline-date">Semanas 3-6</div>
                    <div class="timeline-title">Auditoría de Seguridad</div>
                    <div class="timeline-description">
                        Auditoría profesional con CertiK, Hacken o OpenZeppelin ($25,000)
                    </div>
                </div>
                
                <div class="timeline-item">
                    <div class="timeline-dot"></div>
                    <div class="timeline-date">Semanas 7-8</div>
                    <div class="timeline-title">Preparación Final</div>
                    <div class="timeline-description">
                        Setup multi-sig wallet, preparación de liquidez ($100,000)
                    </div>
                </div>
                
                <div class="timeline-item">
                    <div class="timeline-dot"></div>
                    <div class="timeline-date">Semana 9</div>
                    <div class="timeline-title">🚀 Lanzamiento en Mainnet</div>
                    <div class="timeline-description">
                        Deployment en Polygon Mainnet y listing en DEX
                    </div>
                </div>
            </div>
        </div>
    </div>
    
    <!-- Page 3 -->
    <div class="page">
        <!-- Optimizations Achieved -->
        <div class="section">
            <h2 class="section-title">
                <span class="section-icon">🚀</span>
                Optimizaciones Implementadas
            </h2>
            
            <div class="status-grid">
                <div class="status-card">
                    <div class="status-header">
                        <span class="status-title">Storage Packing</span>
                        <span class="status-badge badge-complete">-40% Gas</span>
                    </div>
                    <p style="color: #666; font-size: 14px;">
                        Variables reorganizadas en slots optimizados, reduciendo significativamente 
                        el costo de almacenamiento y lectura.
                    </p>
                </div>
                
                <div class="status-card">
                    <div class="status-header">
                        <span class="status-title">Assembly Optimization</span>
                        <span class="status-badge badge-complete">-35% Gas</span>
                    </div>
                    <p style="color: #666; font-size: 14px;">
                        Operaciones críticas implementadas en assembly para máxima eficiencia 
                        en batch transfers.
                    </p>
                </div>
                
                <div class="status-card">
                    <div class="status-header">
                        <span class="status-title">Unchecked Math</span>
                        <span class="status-badge badge-complete">-15% Gas</span>
                    </div>
                    <p style="color: #666; font-size: 14px;">
                        Operaciones matemáticas seguras sin verificación redundante donde 
                        es matemáticamente imposible el overflow.
                    </p>
                </div>
                
                <div class="status-card">
                    <div class="status-header">
                        <span class="status-title">Circuit Breakers</span>
                        <span class="status-badge badge-complete">Seguridad+</span>
                    </div>
                    <p style="color: #666; font-size: 14px;">
                        Sistema de emergencia automático con capacidad de pausa temporal 
                        y recuperación de fondos.
                    </p>
                </div>
            </div>
        </div>
        
        <!-- Risk Assessment -->
        <div class="section">
            <h2 class="section-title">
                <span class="section-icon">⚠️</span>
                Evaluación de Riesgos
            </h2>
            
            <table class="data-table">
                <thead>
                    <tr>
                        <th>Categoría</th>
                        <th>Nivel</th>
                        <th>Estado</th>
                        <th>Mitigación</th>
                    </tr>
                </thead>
                <tbody>
                    <tr>
                        <td><strong>Técnico</strong></td>
                        <td><span style="color: #4caf50;">BAJO</span></td>
                        <td>Controlado</td>
                        <td>100% tests pasando, contratos optimizados</td>
                    </tr>
                    <tr>
                        <td><strong>Seguridad</strong></td>
                        <td><span style="color: #ff9800;">MEDIO</span></td>
                        <td>Pendiente</td>
                        <td>Auditoría profesional requerida antes de mainnet</td>
                    </tr>
                    <tr>
                        <td><strong>Liquidez</strong></td>
                        <td><span style="color: #ff9800;">MEDIO</span></td>
                        <td>Planificado</td>
                        <td>$100,000 comprometidos para pool inicial</td>
                    </tr>
                    <tr>
                        <td><strong>Regulatorio</strong></td>
                        <td><span style="color: #ff9800;">MEDIO</span></td>
                        <td>En proceso</td>
                        <td>Revisión legal en progreso, compliance KYC/AML</td>
                    </tr>
                    <tr>
                        <td><strong>Mercado</strong></td>
                        <td><span style="color: #4caf50;">BAJO</span></td>
                        <td>Favorable</td>
                        <td>Utilidad real en ecosistema CTG existente</td>
                    </tr>
                </tbody>
            </table>
        </div>
        
        <!-- Next Steps -->
        <div class="section">
            <h2 class="section-title">
                <span class="section-icon">➡️</span>
                Próximos Pasos Críticos
            </h2>
            
            <div style="display: grid; grid-template-columns: repeat(2, 1fr); gap: 20px;">
                <div style="padding: 20px; background: #f8f8f8; border-radius: 8px; border-left: 4px solid #f44336;">
                    <h3 style="color: #f44336; margin-bottom: 10px;">🔴 Crítico</h3>
                    <ul style="list-style: none; padding: 0;">
                        <li style="margin-bottom: 10px;">
                            <span class="check">▶</span> Auditoría de Seguridad ($25,000)
                        </li>
                        <li style="margin-bottom: 10px;">
                            <span class="check">▶</span> Setup Multi-sig Wallet (3-de-5)
                        </li>
                        <li>
                            <span class="check">▶</span> Liquidez Inicial ($100,000)
                        </li>
                    </ul>
                </div>
                
                <div style="padding: 20px; background: #f8f8f8; border-radius: 8px; border-left: 4px solid #ff9800;">
                    <h3 style="color: #ff9800; margin-bottom: 10px;">🟡 Importante</h3>
                    <ul style="list-style: none; padding: 0;">
                        <li style="margin-bottom: 10px;">
                            <span class="warning">▶</span> Revisión Legal ($8,000)
                        </li>
                        <li style="margin-bottom: 10px;">
                            <span class="warning">▶</span> Marketing y PR ($20,000)
                        </li>
                        <li>
                            <span class="warning">▶</span> Community Building
                        </li>
                    </ul>
                </div>
            </div>
        </div>
        
        <!-- Footer -->
        <div class="footer">
            <div class="footer-logo">
                <span class="footer-logo-text">CTG</span>
            </div>
            <p style="color: #999; font-size: 12px; margin-bottom: 10px;">
                CTG One Corporation © 2025 • Todos los derechos reservados
            </p>
            <p style="color: #999; font-size: 12px;">
                Building the Future of Hospitality Payments • www.ctgone.com
            </p>
            <div class="confidential">
                Documento Confidencial - Información Propietaria
            </div>
        </div>
    </div>
</body>
</html>
`;

async function generatePDF() {
    console.log('🎨 Generando Informe Profesional de Estado del Proyecto...');
    
    // Write HTML file
    const htmlPath = path.join(__dirname, '..', 'project-status-report.html');
    fs.writeFileSync(htmlPath, htmlContent);
    console.log('📝 HTML generado');
    
    // Launch browser and generate PDF
    const browser = await chromium.launch({ headless: true });
    const page = await browser.newPage();
    
    // Load HTML
    await page.goto(`file://${htmlPath}`, { waitUntil: 'networkidle' });
    console.log('🌐 HTML cargado en el navegador');
    
    // Generate PDF
    const pdfPath = path.join(__dirname, '..', 'CTG-One-Project-Status-Report.pdf');
    await page.pdf({
        path: pdfPath,
        format: 'A4',
        printBackground: true,
        margin: {
            top: '10mm',
            right: '10mm',
            bottom: '10mm',
            left: '10mm'
        }
    });
    
    console.log(`✅ PDF generado exitosamente: ${pdfPath}`);
    
    // Get file size
    const stats = fs.statSync(pdfPath);
    const fileSizeInMB = (stats.size / (1024 * 1024)).toFixed(2);
    console.log(`📊 Tamaño del archivo: ${fileSizeInMB} MB`);
    
    // Clean up
    await browser.close();
    fs.unlinkSync(htmlPath);
    console.log('🧹 Archivos temporales eliminados');
    
    console.log(`
═══════════════════════════════════════════════════════════
✨ INFORME GENERADO EXITOSAMENTE ✨
═══════════════════════════════════════════════════════════

📄 Archivo: CTG-One-Project-Status-Report.pdf
📊 Tamaño: ${fileSizeInMB} MB
🎨 Diseño: Corporativo con colores negro mate y dorado
🌐 Website: www.ctgone.com
📈 Estado: 92% Completado - 100% Tests Pasando

═══════════════════════════════════════════════════════════
    `);
}

// Run the generator
generatePDF().catch(console.error);