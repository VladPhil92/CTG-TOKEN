const { chromium } = require('playwright');
const fs = require('fs').promises;
const path = require('path');

async function generateInvestorPDF() {
    console.log('🚀 Iniciando generación de PDF para inversionistas...\n');

    const browser = await chromium.launch();
    const page = await browser.newPage();

    // Read HTML template
    console.log('📄 Leyendo template HTML...');
    const htmlPath = path.join(__dirname, '../investor-report-complete.html');
    let htmlContent = await fs.readFile(htmlPath, 'utf-8');

    // Replace logo path with absolute path
    const logoPath = path.join(__dirname, '../images/logo/CTGLOGO.jpeg');
    htmlContent = htmlContent.replace(
        'src="CTGLOGO.jpeg"',
        `src="file://${logoPath}"`
    );

    // Create temporary HTML file
    const tempHtmlPath = path.join(__dirname, '../temp-investor-doc.html');
    await fs.writeFile(tempHtmlPath, htmlContent);
    console.log('✅ Template HTML preparado\n');

    // Navigate and wait for charts to render
    console.log('🎨 Renderizando gráficos Chart.js...');
    await page.goto(`file://${tempHtmlPath}`, {
        waitUntil: 'networkidle'
    });

    // Wait extra time for charts to fully render
    await page.waitForTimeout(3000);
    console.log('✅ Gráficos renderizados\n');

    // Generate PDF
    console.log('📄 Generando PDF...');
    const pdfPath = path.join(__dirname, '../CTG-One-Investment-Report.pdf');
    
    await page.pdf({
        path: pdfPath,
        format: 'A4',
        printBackground: true,
        margin: {
            top: '0',
            right: '0',
            bottom: '0',
            left: '0'
        },
        preferCSSPageSize: true
    });

    console.log('✅ PDF generado exitosamente\n');

    // Clean up
    await fs.unlink(tempHtmlPath);
    await browser.close();

    // Get file stats
    const stats = await fs.stat(pdfPath);
    const fileSizeMB = (stats.size / (1024 * 1024)).toFixed(2);

    console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
    console.log('');
    console.log('   ✨ CTG ONE INVESTMENT REPORT GENERADO ✨');
    console.log('');
    console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
    console.log('');
    console.log(`   📁 Archivo:    CTG-One-Investment-Report.pdf`);
    console.log(`   📊 Tamaño:     ${fileSizeMB} MB`);
    console.log(`   📄 Páginas:    10 páginas`);
    console.log(`   📈 Gráficos:   10 gráficos interactivos`);
    console.log('');
    console.log('   📍 Ubicación:');
    console.log(`      ${pdfPath}`);
    console.log('');
    console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
    console.log('');
    console.log('   Contenido:');
    console.log('   ├─ 01. Cover Page');
    console.log('   ├─ 02. Executive Summary');
    console.log('   ├─ 03. Business Model');
    console.log('   ├─ 04. Market Opportunity');
    console.log('   ├─ 05. Tokenomics');
    console.log('   ├─ 06. Financial Projections');
    console.log('   ├─ 07. Technical Security');
    console.log('   ├─ 08. Development Roadmap');
    console.log('   ├─ 09. Investment Tiers');
    console.log('   └─ 10. Investment Summary');
    console.log('');
    console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n');
}

// Run the function
generateInvestorPDF().catch(error => {
    console.error('❌ Error generando PDF:', error);
    process.exit(1);
});
