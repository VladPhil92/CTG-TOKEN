const PDFDocument = require('pdfkit');
const fs = require('fs');
const path = require('path');

// Configuración de colores y estilos
const COLORS = {
    black: '#1a1a1a',
    darkGray: '#333333',
    gray: '#666666',
    lightGray: '#999999',
    border: '#cccccc',
    background: '#f5f5f5',
    white: '#ffffff'
};

const FONTS = {
    regular: 'Helvetica',
    bold: 'Helvetica-Bold',
    italic: 'Helvetica-Oblique'
};

class InvestorPanelPDF {
    constructor() {
        this.doc = new PDFDocument({
            size: 'A4',
            margins: { top: 60, bottom: 60, left: 60, right: 60 },
            bufferPages: true
        });
        this.pageWidth = 595.28;
        this.pageHeight = 841.89;
        this.marginTop = 60;
        this.marginBottom = 60;
        this.marginLeft = 60;
        this.marginRight = 60;
        this.contentWidth = this.pageWidth - this.marginLeft - this.marginRight;
        this.usableHeight = this.pageHeight - this.marginTop - this.marginBottom;
        this.y = this.marginTop;
    }

    // Calcular altura de texto
    getTextHeight(text, width, fontSize = 11, lineGap = 4) {
        this.doc.font(FONTS.regular).fontSize(fontSize);
        return this.doc.heightOfString(text, { width, lineGap });
    }

    // Nueva página
    newPage() {
        this.doc.addPage();
        this.y = this.marginTop;
    }

    // Verificar si necesita nueva página - SIEMPRE mover completo si no cabe
    needsNewPage(requiredSpace) {
        return (this.y + requiredSpace) > (this.pageHeight - this.marginBottom);
    }

    // Asegurar espacio o ir a nueva página
    ensureSpace(requiredSpace) {
        if (this.needsNewPage(requiredSpace)) {
            this.newPage();
            return true;
        }
        return false;
    }

    drawLine(y, width = this.contentWidth) {
        this.doc
            .strokeColor(COLORS.border)
            .lineWidth(1)
            .moveTo(this.marginLeft, y)
            .lineTo(this.marginLeft + width, y)
            .stroke();
    }

    // ===== PORTADA =====
    drawCover() {
        // Marco exterior
        this.doc
            .strokeColor(COLORS.black)
            .lineWidth(3)
            .rect(30, 30, this.pageWidth - 60, this.pageHeight - 60)
            .stroke();

        // Logo
        const logoPath = path.join(__dirname, '..', 'logo-base64.txt');
        try {
            const logoBase64 = fs.readFileSync(logoPath, 'utf8').trim();
            const logoBuffer = Buffer.from(logoBase64, 'base64');
            this.doc.image(logoBuffer, (this.pageWidth - 120) / 2, 180, { width: 120 });
        } catch (e) {
            console.log('Logo no encontrado, continuando sin logo');
        }

        // Título principal
        this.doc
            .font(FONTS.regular)
            .fontSize(42)
            .fillColor(COLORS.black)
            .text('CTG ONE', 0, 340, { align: 'center', width: this.pageWidth });

        // Subtítulo
        this.doc
            .fontSize(20)
            .fillColor(COLORS.darkGray)
            .text('Panel de Inversionistas', 0, 400, { align: 'center', width: this.pageWidth });

        // Línea decorativa
        this.doc
            .strokeColor(COLORS.black)
            .lineWidth(2)
            .moveTo(this.pageWidth / 2 - 50, 450)
            .lineTo(this.pageWidth / 2 + 50, 450)
            .stroke();

        // Tagline
        this.doc
            .font(FONTS.italic)
            .fontSize(14)
            .fillColor(COLORS.gray)
            .text('Token Utility para el Ecosistema CTG', 0, 480, { align: 'center', width: this.pageWidth });

        // Ubicación
        this.doc
            .font(FONTS.regular)
            .fontSize(16)
            .fillColor(COLORS.darkGray)
            .text('Cartagena, Colombia', 0, 520, { align: 'center', width: this.pageWidth });

        // Fecha
        this.doc
            .fontSize(14)
            .fillColor(COLORS.gray)
            .text('Noviembre 2025', 0, 550, { align: 'center', width: this.pageWidth });

        // Confidencial
        this.doc
            .fontSize(10)
            .fillColor(COLORS.lightGray)
            .text('DOCUMENTO CONFIDENCIAL', 0, this.pageHeight - 80, { align: 'center', width: this.pageWidth });
    }

    // ===== TÍTULO DE SECCIÓN =====
    drawSectionTitle(title) {
        const height = 55;
        this.ensureSpace(height);
        
        this.doc
            .font(FONTS.bold)
            .fontSize(22)
            .fillColor(COLORS.black)
            .text(title, this.marginLeft, this.y);
        
        this.y += 32;
        this.drawLine(this.y);
        this.y += 23;
    }

    // ===== SUBTÍTULO =====
    drawSubtitle(title) {
        const height = 35;
        this.ensureSpace(height);
        
        this.doc
            .font(FONTS.bold)
            .fontSize(14)
            .fillColor(COLORS.darkGray)
            .text(title, this.marginLeft, this.y);
        
        this.y += 25;
    }

    // ===== PÁRRAFO =====
    drawParagraph(text) {
        const textHeight = this.getTextHeight(text, this.contentWidth);
        const totalHeight = textHeight + 15;
        
        this.ensureSpace(totalHeight);
        
        this.doc
            .font(FONTS.regular)
            .fontSize(11)
            .fillColor(COLORS.darkGray)
            .text(text, this.marginLeft, this.y, { 
                width: this.contentWidth,
                lineGap: 4
            });
        
        this.y = this.doc.y + 15;
    }

    // ===== LISTA CON BULLETS =====
    drawBulletList(items) {
        // Calcular altura total de la lista
        let totalHeight = 0;
        items.forEach(item => {
            const h = this.getTextHeight(item, this.contentWidth - 20, 11, 2);
            totalHeight += Math.max(h, 16) + 6;
        });
        totalHeight += 15;
        
        // Si no cabe completa, ir a nueva página
        this.ensureSpace(totalHeight);
        
        items.forEach(item => {
            const itemHeight = this.getTextHeight(item, this.contentWidth - 20, 11, 2);
            
            this.doc
                .font(FONTS.regular)
                .fontSize(11)
                .fillColor(COLORS.darkGray)
                .text('•', this.marginLeft, this.y)
                .text(item, this.marginLeft + 15, this.y, { 
                    width: this.contentWidth - 20,
                    lineGap: 2
                });
            
            this.y = this.doc.y + 6;
        });
        this.y += 15;
    }

    // ===== CAJA DE INFORMACIÓN =====
    drawInfoBox(title, content) {
        // Calcular altura
        let contentHeight = 0;
        content.forEach(line => {
            contentHeight += this.getTextHeight(line, this.contentWidth - 50, 10, 2) + 4;
        });
        const boxHeight = 50 + contentHeight;
        
        this.ensureSpace(boxHeight + 20);
        
        // Fondo
        this.doc
            .fillColor(COLORS.background)
            .rect(this.marginLeft, this.y, this.contentWidth, boxHeight)
            .fill();
        
        // Borde izquierdo
        this.doc
            .fillColor(COLORS.black)
            .rect(this.marginLeft, this.y, 4, boxHeight)
            .fill();
        
        // Título
        this.doc
            .font(FONTS.bold)
            .fontSize(12)
            .fillColor(COLORS.black)
            .text(title, this.marginLeft + 20, this.y + 15);
        
        // Contenido
        let contentY = this.y + 38;
        content.forEach(line => {
            this.doc
                .font(FONTS.regular)
                .fontSize(10)
                .fillColor(COLORS.darkGray)
                .text(line, this.marginLeft + 20, contentY, { width: this.contentWidth - 50, lineGap: 2 });
            contentY = this.doc.y + 4;
        });
        
        this.y += boxHeight + 20;
    }

    // ===== TABLA COMPLETA (sin dividir) =====
    drawTable(headers, rows, colWidths = null) {
        const cols = headers.length;
        const defaultWidth = this.contentWidth / cols;
        const widths = colWidths || headers.map(() => defaultWidth);
        const rowHeight = 28;
        const headerHeight = 32;
        
        // Calcular altura total de la tabla
        const totalTableHeight = headerHeight + (rows.length * rowHeight) + 20;
        
        // Si la tabla completa no cabe, ir a nueva página
        this.ensureSpace(totalTableHeight);
        
        let x = this.marginLeft;
        
        // Header
        this.doc
            .fillColor(COLORS.black)
            .rect(this.marginLeft, this.y, this.contentWidth, headerHeight)
            .fill();
        
        headers.forEach((header, i) => {
            this.doc
                .font(FONTS.bold)
                .fontSize(10)
                .fillColor(COLORS.white)
                .text(header, x + 8, this.y + 9, { width: widths[i] - 16 });
            x += widths[i];
        });
        
        this.y += headerHeight;
        
        // Rows
        rows.forEach((row, rowIndex) => {
            // Alternar color de fila
            if (rowIndex % 2 === 0) {
                this.doc
                    .fillColor('#fafafa')
                    .rect(this.marginLeft, this.y, this.contentWidth, rowHeight)
                    .fill();
            }
            
            // Borde inferior
            this.doc
                .strokeColor(COLORS.border)
                .lineWidth(0.5)
                .moveTo(this.marginLeft, this.y + rowHeight)
                .lineTo(this.marginLeft + this.contentWidth, this.y + rowHeight)
                .stroke();
            
            x = this.marginLeft;
            row.forEach((cell, i) => {
                this.doc
                    .font(FONTS.regular)
                    .fontSize(10)
                    .fillColor(COLORS.darkGray)
                    .text(cell, x + 8, this.y + 8, { width: widths[i] - 16 });
                x += widths[i];
            });
            
            this.y += rowHeight;
        });
        
        this.y += 20;
    }

    // ===== STATS GRID =====
    drawStatsGrid(stats) {
        const boxWidth = (this.contentWidth - 20) / 2;
        const boxHeight = 55;
        const rows = Math.ceil(stats.length / 2);
        const totalHeight = rows * (boxHeight + 15) + 10;
        
        this.ensureSpace(totalHeight);
        
        stats.forEach((stat, i) => {
            const col = i % 2;
            const row = Math.floor(i / 2);
            const x = this.marginLeft + col * (boxWidth + 20);
            const y = this.y + row * (boxHeight + 15);
            
            // Borde
            this.doc
                .strokeColor(COLORS.black)
                .lineWidth(1)
                .rect(x, y, boxWidth, boxHeight)
                .stroke();
            
            // Label
            this.doc
                .font(FONTS.regular)
                .fontSize(9)
                .fillColor(COLORS.gray)
                .text(stat.label.toUpperCase(), x + 12, y + 10);
            
            // Value
            this.doc
                .font(FONTS.bold)
                .fontSize(20)
                .fillColor(COLORS.black)
                .text(stat.value, x + 12, y + 26);
        });
        
        this.y += totalHeight;
    }

    // ===== TIMELINE =====
    drawTimeline(items) {
        // Calcular altura total del timeline
        let totalHeight = 0;
        items.forEach(item => {
            let itemHeight = 35;
            if (item.description) itemHeight += 18;
            if (item.details) itemHeight += item.details.length * 16 + 5;
            totalHeight += itemHeight;
        });
        totalHeight += 15;
        
        this.ensureSpace(totalHeight);
        
        items.forEach((item, i) => {
            let itemHeight = 35;
            if (item.description) itemHeight += 18;
            if (item.details) itemHeight += item.details.length * 16 + 5;
            
            // Línea vertical
            if (i < items.length - 1) {
                this.doc
                    .strokeColor(COLORS.border)
                    .lineWidth(2)
                    .moveTo(this.marginLeft + 15, this.y + 18)
                    .lineTo(this.marginLeft + 15, this.y + itemHeight)
                    .stroke();
            }
            
            // Círculo
            this.doc
                .fillColor(COLORS.black)
                .circle(this.marginLeft + 15, this.y + 8, 5)
                .fill();
            
            // Fecha/Título
            this.doc
                .font(FONTS.bold)
                .fontSize(11)
                .fillColor(COLORS.black)
                .text(item.date, this.marginLeft + 35, this.y + 3);
            
            let currentY = this.y + 20;
            
            // Descripción
            if (item.description) {
                this.doc
                    .font(FONTS.italic)
                    .fontSize(10)
                    .fillColor(COLORS.gray)
                    .text(item.description, this.marginLeft + 35, currentY);
                currentY += 18;
            }
            
            // Detalles
            if (item.details) {
                item.details.forEach(detail => {
                    this.doc
                        .font(FONTS.regular)
                        .fontSize(10)
                        .fillColor(COLORS.darkGray)
                        .text('• ' + detail, this.marginLeft + 35, currentY);
                    currentY += 16;
                });
            }
            
            this.y += itemHeight;
        });
        this.y += 15;
    }

    // ===== CAJA DE CONTACTO =====
    drawContactBox() {
        const boxHeight = 90;
        this.ensureSpace(boxHeight + 20);
        
        this.doc
            .fillColor(COLORS.black)
            .rect(this.marginLeft, this.y, this.contentWidth, boxHeight)
            .fill();
        
        this.doc
            .font(FONTS.bold)
            .fontSize(14)
            .fillColor(COLORS.white)
            .text('Contacto para Inversionistas', 0, this.y + 18, { align: 'center', width: this.pageWidth });
        
        this.doc
            .font(FONTS.regular)
            .fontSize(11)
            .text('Email: investors@ctgone.com', 0, this.y + 45, { align: 'center', width: this.pageWidth })
            .text('Website: www.ctgone.com  |  Telegram: @CTGOneInvestors', 0, this.y + 62, { align: 'center', width: this.pageWidth });
        
        this.y += boxHeight + 20;
    }

    // ===== GENERAR CONTENIDO =====
    generateContent() {
        // ===== PORTADA =====
        this.drawCover();
        
        // ===== RESUMEN EJECUTIVO =====
        this.newPage();
        
        this.drawSectionTitle('Resumen Ejecutivo');
        
        this.drawParagraph(
            'CTG One es un token utility ERC-20 diseñado para impulsar el ecosistema de negocios CTG ' +
            'en Cartagena, Colombia. El token facilita pagos, recompensas y servicios dentro del ecosistema, ' +
            'incluyendo CTG Suites (hospitalidad), con un mecanismo deflacionario integrado que reduce ' +
            'progresivamente el suministro disponible.'
        );
        
        this.drawStatsGrid([
            { label: 'Suministro Total', value: '15.98B CTG' },
            { label: 'Blockchain', value: 'Polygon PoS' },
            { label: 'Estándar', value: 'ERC-20' },
            { label: 'Cobertura Tests', value: '100%' }
        ]);
        
        this.drawSubtitle('Características Principales');
        this.drawBulletList([
            'Supply Fijo: 15,980,000,000 tokens (sin capacidad de minteo adicional)',
            'Mecanismo Deflacionario: Quema de tokens reduce suministro permanentemente',
            'Multi-Firma 3/5: Gobernanza segura con múltiples firmantes',
            'Pausable: Función de pausa de emergencia para seguridad',
            'Optimizado en Gas: 26.5% más eficiente que el promedio de la industria',
            'Battle-Tested: Basado en OpenZeppelin v5.0'
        ]);
        
        this.drawSubtitle('Propuesta de Valor');
        this.drawTable(
            ['Aspecto', 'Beneficio', 'Impacto'],
            [
                ['Supply Fijo', 'No dilución por minteo adicional', 'Alto'],
                ['Deflación', 'Reducción progresiva de supply', 'Alto'],
                ['Utilidad Real', 'Uso en ecosistema CTG Suites', 'Alto'],
                ['Seguridad', '100% cobertura de tests, OpenZeppelin', 'Alto'],
                ['Costos Bajos', 'Polygon: gas mínimo vs Ethereum', 'Alto']
            ],
            [150, 210, 115]
        );
        
        // ===== TOKENOMICS =====
        this.newPage();
        
        this.drawSectionTitle('Tokenomics y Distribución');
        
        this.drawParagraph(
            'El suministro total de 15,980,000,000 CTG está completamente definido desde el deployment. ' +
            'No existe función de minteo, garantizando que nunca se crearán tokens adicionales.'
        );
        
        this.drawSubtitle('Distribución Planificada');
        this.drawTable(
            ['Categoría', 'Porcentaje', 'Cantidad (CTG)', 'Propósito'],
            [
                ['Liquidez DEX', '35%', '5,593,000,000', 'QuickSwap Pool'],
                ['Rewards & Staking', '20%', '3,196,000,000', 'Incentivos holders'],
                ['Preventa Privada', '15%', '2,397,000,000', 'Institucionales'],
                ['Preventa Pública', '10%', '1,598,000,000', 'Early adopters'],
                ['Partnerships', '10%', '1,598,000,000', 'Alianzas estratégicas'],
                ['Team', '10%', '1,598,000,000', 'Vesting 12 meses']
            ],
            [115, 70, 115, 175]
        );
        
        this.drawInfoBox('Mecanismo Deflacionario', [
            'Cada transacción en el ecosistema CTG Suites genera un cashback automático',
            'que quema tokens permanentemente. Este mecanismo reduce el suministro',
            'circulante de forma orgánica, aumentando potencialmente el valor de los',
            'tokens restantes según la ley de oferta y demanda.'
        ]);
        
        this.drawSubtitle('Calendario de Vesting');
        this.drawTimeline([
            { 
                date: 'T = 0 (Lanzamiento)',
                details: ['Liquidez DEX disponible', 'Preventa pública liberada', 'Partnerships inicia vesting']
            },
            { 
                date: 'T = 3 meses',
                details: ['Preventa privada: primer unlock (25%)', 'Staking rewards acumulados disponibles']
            },
            { 
                date: 'T = 12 meses (Cliff)',
                details: ['Team tokens: finaliza cliff', 'Preventa privada: 100% desbloqueado']
            }
        ]);
        
        // ===== CASOS DE USO =====
        this.newPage();
        
        this.drawSectionTitle('Casos de Uso y Aplicaciones');
        
        this.drawSubtitle('1. CTG Suites (Hospitalidad)');
        this.drawBulletList([
            'Pagos de Servicios: Reservas de habitaciones, servicios de hotel, experiencias',
            'Descuentos Exclusivos: 5-15% descuento pagando con CTG',
            'Cashback Automático: 2-5% en CTG por cada compra (con quema parcial)',
            'Membresías Premium: Acceso a beneficios VIP pagando con CTG'
        ]);
        
        this.drawSubtitle('2. Staking y Rewards');
        this.drawBulletList([
            'APY Competitivo: 8-15% APY en staking de CTG',
            'Rewards Diarios: Distribución automática de rewards',
            'Liquidity Mining: Incentivos adicionales para LPs en QuickSwap',
            'Governance Futuro: Derecho a voto proporcional al stake'
        ]);
        
        this.drawSubtitle('3. Trading en DEX');
        this.drawBulletList([
            'QuickSwap: Par CTG/MATIC con liquidez profunda',
            'Liquidez Inicial: $100,000 USD equivalente',
            'Fees Bajos: 0.3% fee estándar de Uniswap V2'
        ]);
        
        this.drawSubtitle('4. Partnerships Comerciales');
        this.drawBulletList([
            'Integración POS: Sistema de pago en comercios afiliados',
            'Conversión Automática: CTG → Fiat para merchants',
            'Red de Afiliados: Expansión a otros negocios en Cartagena'
        ]);
        
        this.drawSubtitle('Proyección de ROI');
        this.drawTable(
            ['Escenario', 'Condiciones', 'ROI (12 meses)'],
            [
                ['Conservador', 'Solo hold + deflación 3%', '50-100%'],
                ['Moderado', 'Staking + deflación 6% + crecimiento', '150-250%'],
                ['Optimista', 'Staking + deflación 10% + adopción', '300-500%']
            ],
            [110, 240, 125]
        );
        
        this.drawParagraph(
            'Nota: Proyecciones basadas en modelos econométricos. Los resultados reales pueden variar. ' +
            'No constituye asesoría financiera.'
        );
        
        // ===== TECNOLOGÍA Y SEGURIDAD =====
        this.newPage();
        
        this.drawSectionTitle('Tecnología y Seguridad');
        
        this.drawSubtitle('Arquitectura Técnica');
        this.drawTable(
            ['Componente', 'Especificación', 'Beneficio'],
            [
                ['Blockchain', 'Polygon PoS (Layer 2)', 'Gas bajo, velocidad alta'],
                ['Estándar', 'ERC-20 (OpenZeppelin v5.0)', 'Compatible ecosistema'],
                ['Lenguaje', 'Solidity 0.8.20', 'Overflow protection'],
                ['Tamaño', '6.5 KiB (límite: 24 KiB)', 'Muy optimizado'],
                ['Gas Efficiency', '26.5% mejor que promedio', 'Costos mínimos']
            ],
            [130, 175, 170]
        );
        
        this.drawSubtitle('Medidas de Protección');
        this.drawBulletList([
            'OpenZeppelin Contracts: Framework auditado por Trail of Bits, Consensys',
            '100% Test Coverage: 38 tests automatizados, 0 fallos',
            'Multi-Firma 3/5: Previene acciones unilaterales maliciosas',
            'Pausa de Emergencia: Función para congelar operaciones ante amenazas',
            'Protección Reentrancy: Patrón checks-effects-interactions',
            'No Upgradeable: Código inmutable = mayor confianza'
        ]);
        
        this.drawSubtitle('Vectores de Ataque Analizados');
        this.drawTable(
            ['Vector', 'Protección', 'Estado'],
            [
                ['Reentrancy', 'OpenZeppelin pattern', 'Protegido'],
                ['Integer Overflow', 'Solidity 0.8.x nativo', 'Protegido'],
                ['Ownership Hijacking', 'Multi-sig 3/5', 'Protegido'],
                ['Pause Abuse', 'Multi-sig + Governance', 'Mitigado'],
                ['Token Theft', 'Validación address(this)', 'Protegido'],
                ['Front-Running', 'Slippage DEX', 'Inherente']
            ],
            [140, 180, 155]
        );
        
        this.drawStatsGrid([
            { label: 'Tests Ejecutados', value: '38' },
            { label: 'Cobertura', value: '100%' },
            { label: 'Test Suites', value: '10' },
            { label: 'Fallos', value: '0' }
        ]);
        
        // ===== ROADMAP =====
        this.newPage();
        
        this.drawSectionTitle('Roadmap y Estrategia');
        
        this.drawSubtitle('Plan de Lanzamiento');
        this.drawTimeline([
            {
                date: 'Q4 2025 - Preparación',
                description: 'Estado: En Progreso',
                details: [
                    'Desarrollo del contrato completado',
                    'Testing exhaustivo (100% coverage)',
                    'Deployment en Amoy testnet exitoso',
                    'Documentación para inversionistas'
                ]
            },
            {
                date: 'Q1 2026 - Preventa y Auditoría',
                description: 'Captación de capital',
                details: [
                    'Auditoría completa (3-4 semanas)',
                    'Preventa privada y pública',
                    'Marketing y comunidad'
                ]
            },
            {
                date: 'Q2 2026 - Lanzamiento',
                description: 'Token live en mainnet',
                details: [
                    'Deployment en Polygon mainnet',
                    'Liquidez en QuickSwap',
                    'Listado en CoinGecko/CMC'
                ]
            },
            {
                date: 'Q3-Q4 2026 - Expansión',
                description: 'Crecimiento y gobernanza',
                details: [
                    'Listado en CEX',
                    'Partnerships con merchants',
                    'Implementación DAO'
                ]
            }
        ]);
        
        this.drawSubtitle('Métricas de Éxito (12 meses)');
        this.drawTable(
            ['KPI', 'Meta', 'Impacto'],
            [
                ['Holders Activos', '10,000+', 'Comunidad sólida'],
                ['Volumen DEX', '$100K - $500K/día', 'Liquidez profunda'],
                ['Tokens Staked', '30-50% del supply', 'Menos presión venta'],
                ['Tokens Quemados', '5-10% del supply', 'Deflación visible'],
                ['Merchants', '20-50 negocios', 'Utilidad expandida'],
                ['Market Cap', '$5M - $20M', 'Valoración sólida']
            ],
            [120, 140, 215]
        );
        
        // ===== ANÁLISIS DE RIESGOS =====
        this.newPage();
        
        this.drawSectionTitle('Análisis de Riesgos');
        
        this.drawSubtitle('Matriz de Riesgos');
        this.drawTable(
            ['Categoría', 'Nivel', 'Mitigación'],
            [
                ['Smart Contract', 'Bajo', 'OpenZeppelin + 100% tests + Auditoría'],
                ['Gobernanza', 'Medio', 'Multi-sig 3/5 → DAO futuro'],
                ['Adopción', 'Medio', 'Marketing agresivo + partnerships'],
                ['Regulatorio', 'Medio', 'Utility token, no security'],
                ['Liquidez', 'Bajo', '$100K liquidez inicial + staking'],
                ['Competencia', 'Medio', 'Foco regional + utilidad real']
            ],
            [120, 70, 285]
        );
        
        this.drawInfoBox('Riesgo Crítico: Vulnerabilidad Smart Contract', [
            'Probabilidad: Baja (5%) | Impacto: Crítico',
            'Mitigación: OpenZeppelin v5.0, 100% test coverage, auditoría profesional,',
            'función de pausa de emergencia, bug bounty program post-lanzamiento.'
        ]);
        
        this.drawInfoBox('Riesgo Moderado: Baja Adopción', [
            'Probabilidad: Media (30%) | Impacto: Alto',
            'Mitigación: Foco geográfico (Cartagena), utilidad real desde día 1,',
            'incentivos 8-15% APY, cashback automático, embajadores locales.'
        ]);
        
        this.drawSubtitle('Ventajas Competitivas');
        this.drawBulletList([
            'Tecnología probada (OpenZeppelin, Polygon)',
            'Modelo deflacionario con utilidad real',
            'Foco geográfico específico (ventaja regional)',
            'Costos operativos ultra-bajos (Polygon gas)',
            'Múltiples fuentes de demanda (trading, staking, pagos)'
        ]);
        
        // ===== EQUIPO Y CONTACTO =====
        this.newPage();
        
        this.drawSectionTitle('Equipo y Contacto');
        
        this.drawParagraph(
            'El proyecto CTG One es desarrollado por un equipo multidisciplinario con experiencia en ' +
            'desarrollo blockchain, negocios locales en Cartagena, diseño de tokenomics, marketing y ' +
            'asesoría regulatoria.'
        );
        
        this.drawSubtitle('Estructura Organizacional');
        this.drawTable(
            ['Rol', 'Responsabilidad', 'Multi-Sig'],
            [
                ['CEO / Legal Rep', 'Dirección estratégica', 'Firmante 1/5'],
                ['CTO / Lead Dev', 'Desarrollo técnico', 'Firmante 2/5'],
                ['CFO', 'Finanzas, tokenomics', 'Firmante 3/5'],
                ['Legal Counsel', 'Compliance', 'Firmante 4/5'],
                ['Custody', 'Custodia de keys', 'Firmante 5/5']
            ],
            [130, 220, 125]
        );
        
        this.drawInfoBox('Configuración Multi-Sig', [
            'Wallet: Gnosis Safe 3-of-5',
            'Threshold: 3 firmas requeridas para cualquier acción crítica',
            'Funciones: pause(), unpause(), emergencyWithdrawToken()'
        ]);
        
        this.drawSubtitle('Preventa Privada (Q1 2026)');
        this.drawBulletList([
            'Monto Mínimo: $10,000 USD | Descuento: 30-40%',
            'Vesting: 25% TGE, 75% vesting lineal 9 meses'
        ]);
        
        this.drawSubtitle('Preventa Pública (Q1 2026)');
        this.drawBulletList([
            'Monto Mínimo: $500 USD | Descuento: 15-20%',
            'Vesting: 50% TGE, 50% vesting lineal 3 meses'
        ]);
        
        this.drawSubtitle('Documentación Disponible');
        this.drawBulletList([
            'Whitepaper Técnico (arquitectura del contrato)',
            'Tokenomics Detallado (modelo económico)',
            'Audit Report (post-auditoría Q1 2026)',
            'Legal Opinion (clasificación de token)',
            'Business Plan (estrategia 3 años)'
        ]);
        
        this.drawContactBox();
        
        // ===== DISCLAIMERS =====
        this.newPage();
        
        this.drawSectionTitle('Avisos Legales');
        
        this.drawSubtitle('Aviso de Riesgo');
        this.drawParagraph(
            'La inversión en criptoactivos conlleva riesgos significativos, incluyendo la posible pérdida ' +
            'total del capital invertido. Los tokens CTG One son activos digitales volátiles cuyo precio ' +
            'puede fluctuar significativamente. Las proyecciones de ROI son estimaciones y no constituyen ' +
            'garantías de rendimiento futuro.'
        );
        
        this.drawSubtitle('No Asesoría Financiera');
        this.drawParagraph(
            'Este documento es únicamente informativo y no constituye asesoría financiera, de inversión, ' +
            'legal o tributaria. Consulte con profesionales calificados antes de tomar decisiones de ' +
            'inversión. Los inversionistas deben realizar su propia investigación y due diligence.'
        );
        
        this.drawSubtitle('Clasificación del Token');
        this.drawParagraph(
            'CTG One es un utility token diseñado para facilitar el acceso a servicios dentro del ' +
            'ecosistema CTG. No representa participación accionaria, derecho de propiedad, ni promesa ' +
            'de ganancias. El token no ha sido registrado como security ante ninguna autoridad regulatoria.'
        );
        
        this.drawSubtitle('Restricciones Geográficas');
        this.drawParagraph(
            'Los tokens CTG One no están disponibles para residentes de jurisdicciones donde la venta, ' +
            'distribución o tenencia de criptoactivos esté prohibida. Es responsabilidad del inversionista ' +
            'verificar la legalidad de la adquisición en su jurisdicción.'
        );
        
        this.drawInfoBox('Transparencia y Compliance', [
            'Código fuente: Público y verificable en PolygonScan',
            'Auditoría: Publicada antes del lanzamiento en mainnet',
            'Multi-Sig: Direcciones públicas y verificables',
            'Tokenomics: Distribución transparente on-chain'
        ]);
        
        // Pie de página
        this.y = this.pageHeight - 80;
        this.doc
            .font(FONTS.italic)
            .fontSize(10)
            .fillColor(COLORS.lightGray)
            .text(
                '© 2025 CTG One. Todos los derechos reservados.',
                0, this.y,
                { align: 'center', width: this.pageWidth }
            )
            .text(
                'Este documento es confidencial.',
                0, this.y + 15,
                { align: 'center', width: this.pageWidth }
            );
    }

    // ===== GUARDAR PDF =====
    async save(outputPath) {
        return new Promise((resolve, reject) => {
            const stream = fs.createWriteStream(outputPath);
            this.doc.pipe(stream);
            
            this.generateContent();
            
            this.doc.end();
            
            stream.on('finish', () => resolve(outputPath));
            stream.on('error', reject);
        });
    }
}

// Ejecutar
async function main() {
    console.log('Generando Panel de Inversionistas con PDFKit...');
    
    const pdf = new InvestorPanelPDF();
    const outputPath = path.join(__dirname, '..', 'panel-inversionistas-ctg-one.pdf');
    
    try {
        await pdf.save(outputPath);
        const stats = fs.statSync(outputPath);
        const sizeMB = (stats.size / (1024 * 1024)).toFixed(2);
        
        console.log('✅ PDF generado exitosamente');
        console.log(`📄 Ubicación: ${outputPath}`);
        console.log(`📊 Tamaño: ${sizeMB} MB`);
    } catch (error) {
        console.error('❌ Error generando PDF:', error);
        process.exit(1);
    }
}

main();
