const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');

async function generateInvestorPanelPDF() {
    console.log('Iniciando generación de Panel de Inversionistas...');

    // Leer el logo en base64
    const logoPath = path.join(__dirname, '..', 'logo-base64.txt');
    let logoBase64 = '';
    try {
        logoBase64 = fs.readFileSync(logoPath, 'utf8').trim();
    } catch (e) {
        console.log('Logo no encontrado, continuando sin logo');
    }

    const browser = await chromium.launch();
    const page = await browser.newPage();

    const htmlContent = `
<!DOCTYPE html>
<html lang="es">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>CTG One - Panel de Inversionistas</title>
    <style>
        * {
            margin: 0;
            padding: 0;
            box-sizing: border-box;
        }

        body {
            font-family: 'Georgia', 'Times New Roman', serif;
            line-height: 1.7;
            color: #1a1a1a;
            background: white;
        }

        .page {
            padding: 50px 70px;
            page-break-after: always;
            page-break-inside: avoid;
            min-height: 100vh;
        }

        /* Prevent breaking inside important elements */
        .info-card, .success-box, .highlight-box, table, .timeline-item, .stat-card {
            page-break-inside: avoid;
        }

        h1, h2, h3 {
            page-break-after: avoid;
            page-break-inside: avoid;
        }

        h2 + .info-card,
        h2 + table,
        h2 + .timeline,
        h2 + .success-box,
        h2 + .highlight-box,
        h3 + ul,
        h3 + ol,
        h3 + p,
        h3 + table {
            page-break-before: avoid;
        }

        /* Cover Page - Minimalist B&W */
        .cover {
            display: flex;
            flex-direction: column;
            justify-content: center;
            align-items: center;
            min-height: 100vh;
            background: white;
            color: #1a1a1a;
            text-align: center;
            border: 3px solid #1a1a1a;
            margin: 20px;
            padding: 60px;
        }

        .cover-logo {
            width: 180px;
            height: auto;
            margin-bottom: 50px;
        }

        .cover h1 {
            font-size: 48px;
            font-weight: 400;
            margin-bottom: 15px;
            letter-spacing: 8px;
            text-transform: uppercase;
            border: none;
            padding: 0;
        }

        .cover .subtitle {
            font-size: 22px;
            margin-bottom: 30px;
            font-weight: 300;
            letter-spacing: 3px;
        }

        .cover .divider {
            width: 100px;
            height: 2px;
            background: #1a1a1a;
            margin: 40px 0;
        }

        .cover .tagline {
            font-size: 16px;
            font-style: italic;
            margin-bottom: 20px;
            color: #444;
        }

        .cover .location {
            font-size: 18px;
            letter-spacing: 2px;
            margin-bottom: 60px;
        }

        .cover .date {
            font-size: 14px;
            letter-spacing: 1px;
            margin-top: 40px;
        }

        .cover .confidential {
            position: absolute;
            bottom: 60px;
            font-size: 11px;
            letter-spacing: 2px;
            text-transform: uppercase;
            color: #666;
        }

        /* Headers - Minimalist */
        h1 {
            font-size: 32px;
            color: #1a1a1a;
            margin-bottom: 30px;
            padding-bottom: 15px;
            border-bottom: 2px solid #1a1a1a;
            font-weight: 400;
            letter-spacing: 2px;
        }

        h2 {
            font-size: 24px;
            color: #1a1a1a;
            margin-top: 40px;
            margin-bottom: 20px;
            font-weight: 400;
            letter-spacing: 1px;
        }

        h3 {
            font-size: 18px;
            color: #333;
            margin-top: 30px;
            margin-bottom: 15px;
            font-weight: 600;
        }

        /* Content Blocks - B&W */
        .info-card {
            background: #fafafa;
            padding: 30px;
            border: 1px solid #ddd;
            margin: 25px 0;
        }

        .highlight-box {
            background: #f5f5f5;
            border-left: 3px solid #1a1a1a;
            padding: 25px;
            margin: 25px 0;
        }

        .success-box {
            background: #fafafa;
            border: 1px solid #1a1a1a;
            padding: 25px;
            margin: 25px 0;
        }

        /* Tables - Minimalist */
        table {
            width: 100%;
            border-collapse: collapse;
            margin: 25px 0;
            font-size: 14px;
        }

        thead {
            background: #1a1a1a;
            color: white;
        }

        th {
            padding: 15px;
            text-align: left;
            font-weight: 400;
            letter-spacing: 1px;
            text-transform: uppercase;
            font-size: 12px;
        }

        td {
            padding: 14px 15px;
            border-bottom: 1px solid #ddd;
        }

        tbody tr:nth-child(even) {
            background-color: #f9f9f9;
        }

        /* Stats Grid */
        .stats-grid {
            display: grid;
            grid-template-columns: repeat(2, 1fr);
            gap: 20px;
            margin: 30px 0;
        }

        .stat-card {
            background: white;
            padding: 25px;
            border: 1px solid #1a1a1a;
        }

        .stat-label {
            font-size: 11px;
            color: #666;
            text-transform: uppercase;
            letter-spacing: 2px;
            margin-bottom: 10px;
        }

        .stat-value {
            font-size: 28px;
            font-weight: 400;
            color: #1a1a1a;
        }

        .stat-unit {
            font-size: 14px;
            color: #666;
            margin-left: 5px;
        }

        /* Lists */
        ul, ol {
            margin: 20px 0;
            padding-left: 25px;
        }

        li {
            margin: 12px 0;
            line-height: 1.8;
        }

        .check {
            font-weight: bold;
        }

        /* Timeline - Minimalist */
        .timeline {
            position: relative;
            padding: 20px 0;
            margin: 30px 0;
        }

        .timeline-item {
            padding: 25px;
            margin: 20px 0;
            background: #fafafa;
            border-left: 3px solid #1a1a1a;
        }

        .timeline-date {
            font-weight: 600;
            color: #1a1a1a;
            font-size: 16px;
            margin-bottom: 10px;
            letter-spacing: 1px;
        }

        /* Chart placeholder */
        .chart-placeholder {
            background: #f9f9f9;
            border: 1px dashed #ccc;
            padding: 40px;
            text-align: center;
            color: #666;
            margin: 20px 0;
        }

        p {
            margin-bottom: 15px;
        }

        strong {
            font-weight: 600;
        }

        @media print {
            .page {
                page-break-after: always;
            }
        }
    </style>
</head>
<body>

    <!-- PORTADA -->
    <div class="cover">
        ${logoBase64 ? '<img src="data:image/jpeg;base64,' + logoBase64 + '" class="cover-logo" alt="CTG Logo">' : ''}
        <h1>CTG One</h1>
        <div class="subtitle">Panel de Inversionistas</div>
        <div class="divider"></div>
        <div class="tagline">Token Utility para el Ecosistema CTG</div>
        <div class="location">Cartagena, Colombia</div>
        <div class="date">Noviembre 2025</div>
        <div class="confidential">Documento Confidencial</div>
    </div>

    <!-- RESUMEN EJECUTIVO -->
    <div class="page">
        <h1>Resumen Ejecutivo</h1>
        
        <div class="info-card">
            <h2>Visión General del Proyecto</h2>
            <p style="font-size: 16px; line-height: 1.9;">
                <strong>CTG One</strong> es un token utility ERC-20 diseñado para impulsar el ecosistema de negocios CTG 
                en Cartagena, Colombia. El token facilita pagos, recompensas y servicios dentro del ecosistema, 
                incluyendo CTG Suites (hospitalidad), con un mecanismo deflacionario integrado que reduce 
                progresivamente el suministro disponible.
            </p>
        </div>

        <div class="stats-grid">
            <div class="stat-card">
                <div class="stat-label">Suministro Total</div>
                <div class="stat-value">15.98B <span class="stat-unit">CTG</span></div>
            </div>
            <div class="stat-card">
                <div class="stat-label">Blockchain</div>
                <div class="stat-value">Polygon <span class="stat-unit">PoS</span></div>
            </div>
            <div class="stat-card">
                <div class="stat-label">Estándar</div>
                <div class="stat-value">ERC-20</div>
            </div>
            <div class="stat-card">
                <div class="stat-label">Cobertura de Tests</div>
                <div class="stat-value">100%</div>
            </div>
        </div>

        <h2>Características Principales</h2>
        <div class="success-box">
            <ul style="list-style: none; padding-left: 0;">
                <li><strong>[+]</strong> Supply Fijo: 15,980,000,000 tokens (sin capacidad de minteo adicional)</li>
                <li><strong>[+]</strong> Mecanismo Deflacionario: Quema de tokens reduce suministro permanentemente</li>
                <li><strong>[+]</strong> Multi-Firma 3/5: Gobernanza segura con múltiples firmantes</li>
                <li><strong>[+]</strong> Pausable: Función de pausa de emergencia para seguridad</li>
                <li><strong>[+]</strong> Optimizado en Gas: 26.5% más eficiente que el promedio de la industria</li>
                <li><strong>[+]</strong> Battle-Tested: Basado en OpenZeppelin v5.0</li>
            </ul>
        </div>

        <h2>Propuesta de Valor</h2>
        <table>
            <thead>
                <tr>
                    <th>Aspecto</th>
                    <th>Beneficio</th>
                    <th>Impacto</th>
                </tr>
            </thead>
            <tbody>
                <tr>
                    <td>Supply Fijo</td>
                    <td>No dilución por minteo adicional</td>
                    <td>Alto</td>
                </tr>
                <tr>
                    <td>Deflación</td>
                    <td>Reducción progresiva de supply</td>
                    <td>Alto</td>
                </tr>
                <tr>
                    <td>Utilidad Real</td>
                    <td>Uso en ecosistema CTG Suites</td>
                    <td>Alto</td>
                </tr>
                <tr>
                    <td>Seguridad</td>
                    <td>100% cobertura de tests, OpenZeppelin</td>
                    <td>Alto</td>
                </tr>
                <tr>
                    <td>Costos Bajos</td>
                    <td>Polygon: gas mínimo vs Ethereum</td>
                    <td>Alto</td>
                </tr>
            </tbody>
        </table>
    </div>

    <!-- TOKENOMICS -->
    <div class="page">
        <h1>Tokenomics y Distribución</h1>

        <div class="info-card">
            <h2>Estructura de Suministro</h2>
            <p style="font-size: 18px;">
                El suministro total de 15,980,000,000 CTG está completamente definido desde el deployment. 
                <strong>No existe función de minteo</strong>, garantizando que nunca se crearán tokens adicionales.
            </p>
        </div>

        <h2>Distribución Planificada</h2>
        <table>
            <thead>
                <tr>
                    <th>Categoría</th>
                    <th>Porcentaje</th>
                    <th>Cantidad (CTG)</th>
                    <th>Propósito</th>
                </tr>
            </thead>
            <tbody>
                <tr>
                    <td><strong>Liquidez DEX</strong></td>
                    <td>35%</td>
                    <td>5,593,000,000</td>
                    <td>QuickSwap Liquidity Pool</td>
                </tr>
                <tr>
                    <td><strong>Rewards & Staking</strong></td>
                    <td>20%</td>
                    <td>3,196,000,000</td>
                    <td>Incentivos para holders</td>
                </tr>
                <tr>
                    <td><strong>Preventa Privada</strong></td>
                    <td>15%</td>
                    <td>2,397,000,000</td>
                    <td>Inversores institucionales</td>
                </tr>
                <tr>
                    <td><strong>Preventa Pública</strong></td>
                    <td>10%</td>
                    <td>1,598,000,000</td>
                    <td>Comunidad early adopters</td>
                </tr>
                <tr>
                    <td><strong>Partnerships</strong></td>
                    <td>10%</td>
                    <td>1,598,000,000</td>
                    <td>Alianzas estratégicas</td>
                </tr>
                <tr>
                    <td><strong>Team</strong></td>
                    <td>10%</td>
                    <td>1,598,000,000</td>
                    <td>Vesting 12 meses cliff</td>
                </tr>
            </tbody>
        </table>

        <div class="chart-placeholder">
            <h3>Distribución Visual del Suministro</h3>
            <p>Liquidez 35% | Rewards 20% | Preventa Privada 15% | Preventa Pública 10% | Partnerships 10% | Team 10%</p>
        </div>

        <div class="highlight-box">
            <h3>Mecanismo Deflacionario</h3>
            <p style="font-size: 16px; line-height: 1.8;">
                Cada transacción en el ecosistema CTG Suites genera un cashback automático que 
                <strong>quema tokens permanentemente</strong>. Este mecanismo reduce el suministro circulante 
                de forma orgánica, aumentando potencialmente el valor de los tokens restantes según 
                la ley de oferta y demanda.
            </p>
            <p style="margin-top: 15px; font-size: 16px;">
                <strong>Ejemplo:</strong> Si se queman 1,000,000,000 CTG (6.25% del supply) en el primer año, 
                el suministro circulante se reduce a 14,980,000,000 CTG, haciendo cada token más escaso.
            </p>
        </div>

        <h2>Vesting y Lock-up</h2>
        <div class="timeline">
            <div class="timeline-item">
                <div class="timeline-date">T = 0 (Lanzamiento)</div>
                <p>• Liquidez DEX disponible inmediatamente<br>
                   • Preventa pública liberada<br>
                   • Partnerships inicia vesting gradual</p>
            </div>
            <div class="timeline-item">
                <div class="timeline-date">T = 3 meses</div>
                <p>• Preventa privada: primer unlock (25%)<br>
                   • Staking rewards acumulados disponibles</p>
            </div>
            <div class="timeline-item">
                <div class="timeline-date">T = 12 meses (Cliff)</div>
                <p>• Team tokens: finaliza período de cliff<br>
                   • Preventa privada: 100% desbloqueado<br>
                   • Vesting lineal continúa para team (24 meses adicionales)</p>
            </div>
        </div>
    </div>

    <!-- CASOS DE USO -->
    <div class="page">
        <h1>Casos de Uso y Aplicaciones</h1>

        <h2>Ecosistema CTG - Utilidad Real</h2>
        
        <div class="info-card">
            <h3>1. CTG Suites (Hospitalidad)</h3>
            <ul>
                <li><strong>Pagos de Servicios:</strong> Reservas de habitaciones, servicios de hotel, experiencias</li>
                <li><strong>Descuentos Exclusivos:</strong> 5-15% descuento pagando con CTG</li>
                <li><strong>Cashback Automático:</strong> 2-5% en CTG por cada compra (con quema parcial)</li>
                <li><strong>Membresías Premium:</strong> Acceso a beneficios VIP pagando con CTG</li>
            </ul>
        </div>

        <div class="info-card">
            <h3>2. Staking y Rewards</h3>
            <ul>
                <li><strong>APY Competitivo:</strong> 8-15% APY en staking de CTG</li>
                <li><strong>Rewards Diarios:</strong> Distribución automática de rewards</li>
                <li><strong>Liquidity Mining:</strong> Incentivos adicionales para LPs en QuickSwap</li>
                <li><strong>Governance Futuro:</strong> Derecho a voto proporcional al stake</li>
            </ul>
        </div>

        <div class="info-card">
            <h3>3. Trading en DEX</h3>
            <ul>
                <li><strong>QuickSwap:</strong> Par CTG/MATIC con liquidez profunda</li>
                <li><strong>Liquidez Inicial:</strong> $100,000 USD equivalente</li>
                <li><strong>Fees Bajos:</strong> 0.3% fee estándar de Uniswap V2</li>
                <li><strong>Sin Slippage:</strong> Ejecución eficiente de trades</li>
            </ul>
        </div>

        <div class="info-card">
            <h3>4. Partnerships Comerciales</h3>
            <ul>
                <li><strong>Integración POS:</strong> Sistema de pago en comercios afiliados</li>
                <li><strong>Conversión Automática:</strong> CTG → Fiat para merchants</li>
                <li><strong>Red de Afiliados:</strong> Expansión a otros negocios en Cartagena</li>
                <li><strong>B2B Transactions:</strong> Pagos entre empresas del ecosistema</li>
            </ul>
        </div>

        <h2>Flujo de Valor para el Inversor</h2>
        <div class="success-box">
            <h3>Modelo de Apreciación Multi-Canal</h3>
            <ol>
                <li><strong>Compra en Preventa</strong> → Precio preferencial con descuento</li>
                <li><strong>Listing en DEX</strong> → Liquidez instantánea disponible</li>
                <li><strong>Hold o Stake</strong> → Generar rewards pasivos (8-15% APY)</li>
                <li><strong>Deflación Continua</strong> → Supply reduce por quema de tokens</li>
                <li><strong>Adopción Creciente</strong> → Demanda aumenta en ecosistema</li>
                <li><strong>Apreciación de Precio</strong> → Menor supply + mayor demanda = mayor valor</li>
            </ol>
        </div>

        <div class="highlight-box">
            <h3>Ejemplo de ROI Proyectado</h3>
            <table>
                <thead>
                    <tr>
                        <th>Escenario</th>
                        <th>Condiciones</th>
                        <th>ROI Estimado (12 meses)</th>
                    </tr>
                </thead>
                <tbody>
                    <tr>
                        <td>Conservador</td>
                        <td>Solo hold + deflación 3%</td>
                        <td>50-100%</td>
                    </tr>
                    <tr>
                        <td>Moderado</td>
                        <td>Staking + deflación 6% + crecimiento ecosistema</td>
                        <td>150-250%</td>
                    </tr>
                    <tr>
                        <td>Optimista</td>
                        <td>Staking + deflación 10% + adopción masiva</td>
                        <td>300-500%</td>
                    </tr>
                </tbody>
            </table>
            <p style="font-size: 14px; margin-top: 15px; color: #6c757d;">
                <em>Nota: Proyecciones basadas en modelos econométricos. Los resultados reales pueden variar según 
                condiciones de mercado, adopción y variables macroeconómicas. No constituye asesoría financiera.</em>
            </p>
        </div>
    </div>

    <!-- TECNOLOGÍA Y SEGURIDAD -->
    <div class="page">
        <h1>Tecnología y Seguridad</h1>

        <h2>Arquitectura Técnica</h2>
        <div class="info-card">
            <table>
                <thead>
                    <tr>
                        <th>Componente</th>
                        <th>Especificación</th>
                        <th>Beneficio</th>
                    </tr>
                </thead>
                <tbody>
                    <tr>
                        <td>Blockchain</td>
                        <td>Polygon PoS (Layer 2)</td>
                        <td>Gas ultra-bajo, velocidad alta</td>
                    </tr>
                    <tr>
                        <td>Estándar</td>
                        <td>ERC-20 (OpenZeppelin v5.0)</td>
                        <td>Compatible con todo el ecosistema</td>
                    </tr>
                    <tr>
                        <td>Lenguaje</td>
                        <td>Solidity 0.8.20</td>
                        <td>Protección overflow/underflow nativa</td>
                    </tr>
                    <tr>
                        <td>Tamaño Contrato</td>
                        <td>6.5 KiB (límite: 24 KiB)</td>
                        <td>Muy optimizado</td>
                    </tr>
                    <tr>
                        <td>Gas Efficiency</td>
                        <td>26.5% mejor que promedio</td>
                        <td>Costos operativos mínimos</td>
                    </tr>
                </tbody>
            </table>
        </div>

        <h2>Seguridad Multi-Capa</h2>
        <div class="success-box">
            <h3>Medidas de Protección Implementadas</h3>
            <ul style="list-style: none; padding-left: 0;">
                <li><strong>[+]</strong> OpenZeppelin Contracts: Framework auditado por Trail of Bits, Consensys Diligence</li>
                <li><strong>[+]</strong> 100% Test Coverage: 38 tests automatizados, 0 fallos</li>
                <li><strong>[+]</strong> Multi-Firma 3/5: Previene acciones unilaterales maliciosas</li>
                <li><strong>[+]</strong> Pausa de Emergencia: Función para congelar operaciones ante amenazas</li>
                <li><strong>[+]</strong> Protección Reentrancy: Patrón checks-effects-interactions</li>
                <li><strong>[+]</strong> No Upgradeable: Código inmutable = mayor confianza</li>
                <li><strong>[+]</strong> Recuperación de Tokens: Función para rescatar tokens enviados por error</li>
            </ul>
        </div>

        <h2>Vectores de Ataque Analizados</h2>
        <table>
            <thead>
                <tr>
                    <th>Vector de Ataque</th>
                    <th>Protección</th>
                    <th>Estado</th>
                </tr>
            </thead>
            <tbody>
                <tr>
                    <td>Reentrancy</td>
                    <td>OpenZeppelin pattern</td>
                    <td>Protegido</td>
                </tr>
                <tr>
                    <td>Integer Overflow</td>
                    <td>Solidity 0.8.x nativo</td>
                    <td>Protegido</td>
                </tr>
                <tr>
                    <td>Ownership Hijacking</td>
                    <td>Multi-sig 3/5</td>
                    <td>Protegido</td>
                </tr>
                <tr>
                    <td>Pause Abuse</td>
                    <td>Multi-sig + Governance</td>
                    <td>Mitigado</td>
                </tr>
                <tr>
                    <td>Token Theft</td>
                    <td>Validación token != address(this)</td>
                    <td>Protegido</td>
                </tr>
                <tr>
                    <td>Front-Running</td>
                    <td>Slippage protection DEX</td>
                    <td>Inherente</td>
                </tr>
            </tbody>
        </table>

        <div class="highlight-box">
            <h3>Auditoría Profesional Planeada</h3>
            <p>Pre-lanzamiento en mainnet, el contrato será auditado por una de las siguientes firmas:</p>
            <ul>
                <li><strong>CertiK:</strong> Líder mundial en auditoría blockchain</li>
                <li><strong>Hacken:</strong> Especialistas en ciberseguridad y blockchain</li>
                <li><strong>OpenZeppelin:</strong> Estándar de oro en seguridad Ethereum</li>
            </ul>
            <p style="margin-top: 15px;">
                <strong>Timeline:</strong> Auditoría completa estimada en 3-4 semanas antes del lanzamiento oficial.
            </p>
        </div>

        <h2>Resultados de Testing</h2>
        <div class="stats-grid">
            <div class="stat-card">
                <div class="stat-label">Tests Ejecutados</div>
                <div class="stat-value">38</div>
            </div>
            <div class="stat-card">
                <div class="stat-label">Cobertura</div>
                <div class="stat-value">100%</div>
            </div>
            <div class="stat-card">
                <div class="stat-label">Test Suites</div>
                <div class="stat-value">10</div>
            </div>
            <div class="stat-card">
                <div class="stat-label">Fallos</div>
                <div class="stat-value">0</div>
            </div>
        </div>
    </div>

    <!-- ROADMAP -->
    <div class="page">
        <h1>Roadmap y Estrategia</h1>

        <h2>Plan de Lanzamiento</h2>
        
        <div class="timeline">
            <div class="timeline-item">
                <div class="timeline-date">Q4 2025 - Preparación</div>
                <p><strong>Estado:</strong> En Progreso</p>
                <ul>
                    <li>Completado: Desarrollo del contrato</li>
                    <li>Completado: Testing exhaustivo (100% coverage)</li>
                    <li>Completado: Deployment en Amoy testnet</li>
                    <li>Pendiente: Documentación para inversionistas</li>
                    <li>Pendiente: Setup multi-sig wallet (Gnosis Safe)</li>
                    <li>Pendiente: Auditoría profesional programada</li>
                </ul>
            </div>

            <div class="timeline-item">
                <div class="timeline-date">Q1 2026 - Preventa y Auditoría</div>
                <p><strong>Objetivo:</strong> Captación de capital y validación de seguridad</p>
                <ul>
                    <li>Auditoría completa (3-4 semanas)</li>
                    <li>Correcciones post-auditoría si necesario</li>
                    <li>Preventa privada (institucionales)</li>
                    <li>Preventa pública (comunidad)</li>
                    <li>Preparación de liquidez inicial ($100K)</li>
                    <li>Marketing y construcción de comunidad</li>
                </ul>
            </div>

            <div class="timeline-item">
                <div class="timeline-date">Q2 2026 - Lanzamiento</div>
                <p><strong>Objetivo:</strong> Token live en mainnet</p>
                <ul>
                    <li>Deployment en Polygon mainnet</li>
                    <li>Transfer ownership a multi-sig</li>
                    <li>Añadir liquidez en QuickSwap (CTG/MATIC)</li>
                    <li>Listado en CoinGecko y CoinMarketCap</li>
                    <li>Lanzamiento de staking contract</li>
                    <li>Integración con CTG Suites (pagos live)</li>
                </ul>
            </div>

            <div class="timeline-item">
                <div class="timeline-date">Q3 2026 - Expansión</div>
                <p><strong>Objetivo:</strong> Crecimiento del ecosistema</p>
                <ul>
                    <li>Listado en CEX (Gate.io, MEXC, etc.)</li>
                    <li>Mobile app con integración CTG</li>
                    <li>Programa de partnerships con merchants</li>
                    <li>Sistema de cashback automático live</li>
                    <li>Primeros quemas significativas de tokens</li>
                    <li>Marketing agresivo en Cartagena</li>
                </ul>
            </div>

            <div class="timeline-item">
                <div class="timeline-date">Q4 2026 - Gobernanza</div>
                <p><strong>Objetivo:</strong> Descentralización progresiva</p>
                <ul>
                    <li>Implementación de governance DAO</li>
                    <li>Votaciones on-chain de propuestas</li>
                    <li>Transición de multi-sig a DAO</li>
                    <li>Expansión a otros sectores (turismo, retail)</li>
                    <li>Evaluación de versión V3 del contrato</li>
                </ul>
            </div>
        </div>

        <h2>Estrategia de Crecimiento</h2>
        <div class="info-card">
            <h3>Pilares Estratégicos</h3>
            <ol>
                <li><strong>Utilidad Real:</strong> Integración profunda con CTG Suites y negocios locales</li>
                <li><strong>Deflación Orgánica:</strong> Quema continua mediante cashback y fees</li>
                <li><strong>Incentivos Atractivos:</strong> Staking con APY competitivo (8-15%)</li>
                <li><strong>Marketing Regional:</strong> Foco en Cartagena y región Caribe colombiana</li>
                <li><strong>Partnerships Estratégicos:</strong> Alianzas con hoteles, restaurantes, comercios</li>
                <li><strong>Expansión Internacional:</strong> Turistas extranjeros usando CTG</li>
            </ol>
        </div>

        <div class="highlight-box">
            <h3>Métricas de Éxito (12 meses)</h3>
            <table>
                <thead>
                    <tr>
                        <th>KPI</th>
                        <th>Meta</th>
                        <th>Impacto</th>
                    </tr>
                </thead>
                <tbody>
                    <tr>
                        <td>Holders Activos</td>
                        <td>10,000+</td>
                        <td>Base de comunidad sólida</td>
                    </tr>
                    <tr>
                        <td>Volumen Diario DEX</td>
                        <td>$100K - $500K</td>
                        <td>Liquidez profunda</td>
                    </tr>
                    <tr>
                        <td>Tokens Staked</td>
                        <td>30-50% del supply</td>
                        <td>Reducción de presión vendedora</td>
                    </tr>
                    <tr>
                        <td>Tokens Quemados</td>
                        <td>5-10% del supply</td>
                        <td>Deflación visible</td>
                    </tr>
                    <tr>
                        <td>Merchants Integrados</td>
                        <td>20-50 negocios</td>
                        <td>Utilidad real expandida</td>
                    </tr>
                    <tr>
                        <td>Market Cap</td>
                        <td>$5M - $20M</td>
                        <td>Valoración sólida</td>
                    </tr>
                </tbody>
            </table>
        </div>
    </div>

    <!-- RIESGOS Y MITIGACIÓN -->
    <div class="page">
        <h1>Análisis de Riesgos</h1>

        <h2>Matriz de Riesgos</h2>
        <table>
            <thead>
                <tr>
                    <th>Categoría</th>
                    <th>Nivel</th>
                    <th>Probabilidad</th>
                    <th>Mitigación</th>
                </tr>
            </thead>
            <tbody>
                <tr>
                    <td>Smart Contract</td>
                    <td>Bajo</td>
                    <td>Baja</td>
                    <td>OpenZeppelin + 100% tests + Auditoría</td>
                </tr>
                <tr>
                    <td>Gobernanza</td>
                    <td>Medio</td>
                    <td>Media</td>
                    <td>Multi-sig 3/5 → DAO futuro</td>
                </tr>
                <tr>
                    <td>Adopción</td>
                    <td>Medio</td>
                    <td>Media</td>
                    <td>Marketing agresivo + partnerships</td>
                </tr>
                <tr>
                    <td>Regulatorio</td>
                    <td>Medio</td>
                    <td>Baja</td>
                    <td>Utility token, no security</td>
                </tr>
                <tr>
                    <td>Liquidez</td>
                    <td>Bajo</td>
                    <td>Baja</td>
                    <td>$100K liquidez inicial + staking</td>
                </tr>
                <tr>
                    <td>Competencia</td>
                    <td>Medio</td>
                    <td>Media</td>
                    <td>Foco regional + utilidad real</td>
                </tr>
            </tbody>
        </table>

        <h2>Riesgos Técnicos</h2>
        <div class="info-card">
            <h3>Riesgo Crítico: Vulnerabilidad en Smart Contract</h3>
            <p><strong>Probabilidad:</strong> Baja (5%)</p>
            <p><strong>Impacto:</strong> Crítico</p>
            <p><strong>Mitigación:</strong></p>
            <ul>
                <li>Basado en OpenZeppelin v5.0 (battle-tested, millones en TVL)</li>
                <li>100% cobertura de tests (38 tests, 0 fallos)</li>
                <li>Auditoría profesional pre-lanzamiento obligatoria</li>
                <li>Función de pausa de emergencia</li>
                <li>Bug bounty program post-lanzamiento</li>
            </ul>
        </div>

        <div class="info-card">
            <h3>Riesgo Moderado: Abuso de Multi-Sig</h3>
            <p><strong>Probabilidad:</strong> Baja (10%)</p>
            <p><strong>Impacto:</strong> Alto</p>
            <p><strong>Mitigación:</strong></p>
            <ul>
                <li>Requiere colusión de 3 de 5 firmantes</li>
                <li>Firmantes son: CEO, CTO, CFO, Legal, Custodia Institucional</li>
                <li>Timelock en funciones críticas (roadmap futuro)</li>
                <li>Transición a DAO en Q4 2026</li>
                <li>Monitoreo on-chain con alertas públicas</li>
            </ul>
        </div>

        <h2>Riesgos de Mercado</h2>
        <div class="info-card">
            <h3>Riesgo Moderado: Baja Adopción</h3>
            <p><strong>Probabilidad:</strong> Media (30%)</p>
            <p><strong>Impacto:</strong> Alto</p>
            <p><strong>Mitigación:</strong></p>
            <ul>
                <li>Foco geográfico específico (Cartagena, región Caribe)</li>
                <li>Utilidad real desde día 1 (CTG Suites live)</li>
                <li>Marketing intensivo regional</li>
                <li>Incentivos atractivos (8-15% APY staking)</li>
                <li>Cashback automático (2-5%) para usuarios</li>
                <li>Programa de embajadores locales</li>
            </ul>
        </div>

        <div class="info-card">
            <h3>Riesgo Moderado: Volatilidad de Precio</h3>
            <p><strong>Probabilidad:</strong> Alta (60%)</p>
            <p><strong>Impacto:</strong> Medio</p>
            <p><strong>Mitigación:</strong></p>
            <ul>
                <li>Staking incentiva holding a largo plazo</li>
                <li>Vesting de team (12 meses cliff + 24 meses lineal)</li>
                <li>Liquidez inicial profunda ($100K+)</li>
                <li>Deflación continua reduce supply vendible</li>
                <li>Comunicación transparente con comunidad</li>
            </ul>
        </div>

        <h2>Riesgos Regulatorios</h2>
        <div class="info-card">
            <h3>Riesgo Bajo: Clasificación como Security</h3>
            <p><strong>Probabilidad:</strong> Baja (15%)</p>
            <p><strong>Impacto:</strong> Crítico</p>
            <p><strong>Mitigación:</strong></p>
            <ul>
                <li><strong>Utility Token:</strong> Uso funcional en ecosistema, no promesa de ganancias</li>
                <li><strong>No Investment Contract:</strong> Cumple con Howey Test (no security)</li>
                <li><strong>Jurisdicción Clara:</strong> Colombia, regulación favorable a blockchain</li>
                <li><strong>Legal Opinion:</strong> Opinión legal de firma especializada</li>
                <li><strong>KYC/AML:</strong> Implementado en preventa para inversores institucionales</li>
            </ul>
        </div>

        <div class="success-box">
            <h3>Ventajas Competitivas que Reducen Riesgos</h3>
            <ul>
                <li>Tecnología probada (OpenZeppelin, Polygon)</li>
                <li>Equipo experimentado en blockchain y negocios locales</li>
                <li>Modelo deflacionario con utilidad real</li>
                <li>Foco geográfico específico (ventaja regional)</li>
                <li>Costos operativos ultra-bajos (Polygon gas)</li>
                <li>Múltiples fuentes de demanda (trading, staking, pagos, cashback)</li>
            </ul>
        </div>
    </div>

    <!-- EQUIPO Y CONTACTO -->
    <div class="page">
        <h1>Equipo y Contacto</h1>

        <h2>Equipo de Desarrollo</h2>
        <div class="info-card">
            <p style="font-size: 16px; line-height: 1.8;">
                El proyecto CTG One es desarrollado por un equipo multidisciplinario con experiencia en:
            </p>
            <ul>
                <li><strong>Desarrollo Blockchain:</strong> Experiencia en Solidity, Smart Contracts, DeFi</li>
                <li><strong>Negocio Local:</strong> Conocimiento profundo del ecosistema empresarial de Cartagena</li>
                <li><strong>Finanzas:</strong> Diseño de tokenomics, análisis económico</li>
                <li><strong>Marketing:</strong> Estrategias de growth, construcción de comunidad</li>
                <li><strong>Legal:</strong> Asesoría regulatoria, compliance blockchain</li>
            </ul>
        </div>

        <h2>Estructura Organizacional</h2>
        <table>
            <thead>
                <tr>
                    <th>Rol</th>
                    <th>Responsabilidad</th>
                    <th>Participación Multi-Sig</th>
                </tr>
            </thead>
            <tbody>
                <tr>
                    <td>CEO / Legal Rep</td>
                    <td>Dirección estratégica, partnerships</td>
                    <td>Firmante 1/5</td>
                </tr>
                <tr>
                    <td>CTO / Lead Developer</td>
                    <td>Desarrollo técnico, seguridad</td>
                    <td>Firmante 2/5</td>
                </tr>
                <tr>
                    <td>CFO</td>
                    <td>Finanzas, tokenomics, treasury</td>
                    <td>Firmante 3/5</td>
                </tr>
                <tr>
                    <td>Legal Counsel</td>
                    <td>Compliance, regulatorio</td>
                    <td>Firmante 4/5</td>
                </tr>
                <tr>
                    <td>Institutional Custody</td>
                    <td>Seguridad, custodia de keys</td>
                    <td>Firmante 5/5</td>
                </tr>
            </tbody>
        </table>

        <div class="highlight-box">
            <h3>Configuración Multi-Sig</h3>
            <p>
                <strong>Wallet:</strong> Gnosis Safe 3-of-5<br>
                <strong>Threshold:</strong> 3 firmas requeridas para cualquier acción crítica<br>
                <strong>Funciones Protegidas:</strong> pause(), unpause(), emergencyWithdrawToken(), transferOwnership()
            </p>
        </div>

        <h2>Información para Inversionistas</h2>
        <div class="info-card">
            <h3>Oportunidades de Inversión</h3>
            
            <h4>Preventa Privada (Q1 2026)</h4>
            <ul>
                <li><strong>Monto Mínimo:</strong> $10,000 USD</li>
                <li><strong>Descuento:</strong> 30-40% sobre precio de lanzamiento</li>
                <li><strong>Vesting:</strong> 25% TGE, 75% vesting lineal 9 meses</li>
                <li><strong>Bonus:</strong> Acceso a staking early bird con APY premium</li>
            </ul>

            <h4>Preventa Pública (Q1 2026)</h4>
            <ul>
                <li><strong>Monto Mínimo:</strong> $500 USD</li>
                <li><strong>Descuento:</strong> 15-20% sobre precio de lanzamiento</li>
                <li><strong>Vesting:</strong> 50% TGE, 50% vesting lineal 3 meses</li>
                <li><strong>Límite por Wallet:</strong> $5,000 USD máximo</li>
            </ul>
        </div>

        <h2>Documentación Disponible</h2>
        <div class="success-box">
            <ul style="list-style: none; padding-left: 0;">
                <li><strong>[+]</strong> Whitepaper Técnico (arquitectura del contrato)</li>
                <li><strong>[+]</strong> Tokenomics Detallado (modelo económico completo)</li>
                <li><strong>[+]</strong> Audit Report (post-auditoría Q1 2026)</li>
                <li><strong>[+]</strong> Test Results Report (100% coverage)</li>
                <li><strong>[+]</strong> Legal Opinion (clasificación de token)</li>
                <li><strong>[+]</strong> Business Plan (estrategia 3 años)</li>
                <li><strong>[+]</strong> Pitch Deck (presentación ejecutiva)</li>
            </ul>
        </div>

        <h2>Próximos Pasos para Inversionistas</h2>
        <div class="timeline">
            <div class="timeline-item">
                <div class="timeline-date">1. Registro de Interés</div>
                <p>Complete formulario de inversión con datos básicos y monto deseado</p>
            </div>
            <div class="timeline-item">
                <div class="timeline-date">2. Due Diligence</div>
                <p>Acceso a documentación completa, Q&A con equipo, revisión de código</p>
            </div>
            <div class="timeline-item">
                <div class="timeline-date">3. KYC/AML</div>
                <p>Proceso de verificación de identidad (inversores institucionales y preventa privada)</p>
            </div>
            <div class="timeline-item">
                <div class="timeline-date">4. Firma de Acuerdo</div>
                <p>SAFT (Simple Agreement for Future Tokens) o documento equivalente</p>
            </div>
            <div class="timeline-item">
                <div class="timeline-date">5. Transferencia de Fondos</div>
                <p>Depósito en USDC, USDT, MATIC o fiat (wire transfer)</p>
            </div>
            <div class="timeline-item">
                <div class="timeline-date">6. Allocation Confirmado</div>
                <p>Confirmación de cantidad de tokens CTG asignados</p>
            </div>
        </div>

        <div class="info-card" style="background: #1a1a1a; color: white; text-align: center; padding: 40px; border: none;">
            <h2 style="color: white; border: none; margin-bottom: 20px;">Contacto para Inversionistas</h2>
            <p style="font-size: 18px; margin-bottom: 15px;">
                <strong>Email:</strong> investors@ctgone.com<br>
                <strong>Telegram:</strong> @CTGOneInvestors<br>
                <strong>Website:</strong> www.ctgone.com
            </p>
            <p style="font-size: 16px; opacity: 0.9; margin-top: 30px;">
                Para consultas sobre inversión, solicite acceso al Data Room completo
            </p>
        </div>
    </div>

    <!-- DISCLAIMERS -->
    <div class="page">
        <h1>Avisos Legales</h1>

        <div class="info-card">
            <h2>Aviso de Riesgo</h2>
            <p style="font-size: 15px; line-height: 1.8;">
                La inversión en criptoactivos conlleva riesgos significativos, incluyendo la posible pérdida total del capital invertido. 
                Los tokens CTG One son activos digitales volátiles cuyo precio puede fluctuar significativamente en cortos períodos de tiempo. 
                Las proyecciones de ROI presentadas en este documento son estimaciones basadas en modelos econométricos y no constituyen 
                garantías de rendimiento futuro. Los resultados reales pueden variar sustancialmente según las condiciones del mercado, 
                la adopción del token, factores regulatorios y otras variables macroeconómicas.
            </p>
        </div>

        <div class="info-card">
            <h2>No Asesoría Financiera</h2>
            <p style="font-size: 15px; line-height: 1.8;">
                Este documento es únicamente informativo y no constituye asesoría financiera, de inversión, legal, tributaria o de cualquier 
                otro tipo. Antes de tomar cualquier decisión de inversión, consulte con profesionales calificados en su jurisdicción. 
                Los inversionistas deben realizar su propia investigación y due diligence, y solo deben invertir capital que estén dispuestos 
                a perder completamente.
            </p>
        </div>

        <div class="info-card">
            <h2>Clasificación del Token</h2>
            <p style="font-size: 15px; line-height: 1.8;">
                CTG One es un <strong>utility token</strong> diseñado para facilitar el acceso a servicios dentro del ecosistema CTG. 
                No representa una participación accionaria, derecho de propiedad, o promesa de ganancias derivadas del esfuerzo de terceros. 
                El token no ha sido registrado como security ante ninguna autoridad regulatoria. Sin embargo, la clasificación regulatoria 
                puede variar según la jurisdicción y está sujeta a cambios en la legislación aplicable.
            </p>
        </div>

        <div class="info-card">
            <h2>Restricciones Geográficas</h2>
            <p style="font-size: 15px; line-height: 1.8;">
                Los tokens CTG One no están disponibles para residentes o ciudadanos de jurisdicciones donde la venta, distribución o 
                tenencia de criptoactivos esté prohibida o restringida, incluyendo pero no limitado a: Estados Unidos, China, Corea del Norte, 
                Irán, Siria, y otros países sujetos a sanciones internacionales. Es responsabilidad del inversionista cumplir con las leyes 
                y regulaciones aplicables en su jurisdicción.
            </p>
        </div>

        <div class="info-card">
            <h2>Forward-Looking Statements</h2>
            <p style="font-size: 15px; line-height: 1.8;">
                Este documento contiene declaraciones prospectivas sobre planes futuros, proyecciones financieras, roadmap de desarrollo 
                y estrategia de crecimiento. Estas declaraciones están sujetas a riesgos e incertidumbres conocidos y desconocidos que 
                pueden causar que los resultados reales difieran materialmente de los expresados o implícitos en dichas declaraciones. 
                El equipo de CTG One no asume obligación de actualizar estas declaraciones prospectivas.
            </p>
        </div>

        <div class="info-card">
            <h2>Riesgos Tecnológicos</h2>
            <p style="font-size: 15px; line-height: 1.8;">
                A pesar de las medidas de seguridad implementadas, los smart contracts están sujetos a riesgos técnicos incluyendo bugs, 
                vulnerabilidades no detectadas, ataques de hackers, y problemas de la blockchain subyacente (Polygon). Aunque el contrato 
                será auditado profesionalmente, ninguna auditoría puede garantizar la ausencia total de vulnerabilidades. Los inversionistas 
                deben ser conscientes de estos riesgos inherentes a la tecnología blockchain.
            </p>
        </div>

        <div class="highlight-box">
            <h3>📄 Documentos Legales Adicionales</h3>
            <p>Los inversionistas deberán revisar y firmar los siguientes documentos antes de participar:</p>
            <ul>
                <li><strong>SAFT (Simple Agreement for Future Tokens):</strong> Acuerdo de compra de tokens</li>
                <li><strong>Terms and Conditions:</strong> Términos y condiciones de uso del token</li>
                <li><strong>Privacy Policy:</strong> Política de privacidad y manejo de datos</li>
                <li><strong>Risk Disclosure Statement:</strong> Declaración detallada de riesgos</li>
                <li><strong>KYC/AML Form:</strong> Formulario de verificación de identidad</li>
            </ul>
        </div>

        <div class="success-box">
            <h3>Transparencia y Compliance</h3>
            <p style="font-size: 15px; line-height: 1.8;">
                CTG One Corporation está comprometido con la máxima transparencia y el cumplimiento de todas las regulaciones aplicables. 
                Implementamos procesos de KYC/AML para preventa, mantenemos comunicación abierta con la comunidad, y publicamos actualizaciones 
                regulares sobre el progreso del proyecto. Todo el código del smart contract es open source y verificable en PolygonScan.
            </p>
        </div>

        <div style="margin-top: 60px; padding: 30px; background: #f8f9fa; border-radius: 8px; text-align: center;">
            <p style="font-size: 14px; color: #6c757d; line-height: 1.8;">
                <strong>NOTA IMPORTANTE:</strong> Al proceder con la inversión en CTG One, usted reconoce haber leído, comprendido 
                y aceptado todos los términos, condiciones, riesgos y disclaimers presentados en este documento y en los documentos 
                legales asociados. Esta inversión es adecuada únicamente para inversionistas sofisticados que comprenden los riesgos 
                inherentes a los criptoactivos y pueden permitirse perder la totalidad de su inversión.
            </p>
            <p style="font-size: 18px; color: #667eea; margin-top: 30px; font-weight: 600;">
                © 2025 CTG One Corporation. Todos los derechos reservados.
            </p>
        </div>
    </div>

    <div class="footer">
        CTG One - Panel de Inversionistas | Noviembre 2025 | Documento Confidencial
    </div>

</body>
</html>
    `;

    await page.setContent(htmlContent);

    const pdfPath = path.join(__dirname, '..', 'panel-inversionistas-ctg-one.pdf');
    
    await page.pdf({
        path: pdfPath,
        format: 'A4',
        printBackground: true,
        margin: {
            top: '0',
            right: '0',
            bottom: '0',
            left: '0'
        }
    });

    await browser.close();

    console.log('✅ PDF generado exitosamente');
    console.log(`📄 Ubicación: ${pdfPath}`);
    console.log(`📊 Tamaño: ${(fs.statSync(pdfPath).size / 1024 / 1024).toFixed(2)} MB`);

    return pdfPath;
}

generateInvestorPanelPDF().catch(console.error);
