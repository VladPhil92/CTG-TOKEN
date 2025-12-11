const { chromium } = require('playwright');
const fs = require('fs').promises;
const path = require('path');
const { marked } = require('marked');

async function generateAuditPDF() {
    console.log('🚀 Iniciando generación de PDF de auditoría...\n');

    const browser = await chromium.launch();
    const page = await browser.newPage();

    // Read all markdown files
    console.log('📄 Leyendo archivos markdown...');
    const docsDir = path.join(__dirname, '../audit-documentation');
    
    const files = [
        '00-AUDIT-PACKAGE-README.md',
        '01-CONTRACT-ARCHITECTURE.md',
        '02-USE-CASES-AND-SCENARIOS.md',
        '03-TEST-RESULTS-REPORT.md',
        '04-TOKEN-FLOW-DIAGRAM.md'
    ];

    let fullContent = '';
    let sectionNumber = 1;

    for (const file of files) {
        console.log(`   ├─ ${file}`);
        const filePath = path.join(docsDir, file);
        const content = await fs.readFile(filePath, 'utf-8');
        
        // Add section divider
        if (sectionNumber > 1) {
            fullContent += `\n\n<div class="section-divider"></div>\n\n`;
        }
        
        // Convert markdown to HTML
        const htmlContent = marked.parse(content);
        fullContent += htmlContent;
        
        sectionNumber++;
    }

    console.log('✅ Archivos leídos correctamente\n');

    // Read HTML template
    console.log('📝 Leyendo template HTML...');
    const templatePath = path.join(__dirname, '../audit-documentation-consolidated.html');
    let template = await fs.readFile(templatePath, 'utf-8');

    // Replace placeholder sections with actual markdown content
    template = template.replace(
        '<!-- Content from 01-CONTRACT-ARCHITECTURE.md -->',
        fullContent
    );

    // Create temporary HTML file with absolute logo path
    const logoPath = path.join(__dirname, '../images/logo/CTGLOGO.jpeg');
    const logoAbsolutePath = `file://${logoPath}`;
    template = template.replace(
        /src="file:\/\/\/Users\/pablomessier\/Desktop\/MyFiles\/CTG\/ctg-one-poc\/images\/logo\/CTGLOGO\.jpeg"/g,
        `src="${logoAbsolutePath}"`
    );

    const tempHtmlPath = path.join(__dirname, '../temp-audit-doc.html');
    await fs.writeFile(tempHtmlPath, template);
    console.log('✅ Template HTML procesado\n');

    // Generate PDF
    console.log('🎨 Generando PDF...');
    await page.goto(`file://${tempHtmlPath}`, {
        waitUntil: 'networkidle'
    });

    const pdfPath = path.join(__dirname, '../CTG-One-Audit-Documentation.pdf');
    await page.pdf({
        path: pdfPath,
        format: 'A4',
        printBackground: true,
        margin: {
            top: '20mm',
            right: '15mm',
            bottom: '20mm',
            left: '15mm'
        },
        displayHeaderFooter: true,
        headerTemplate: '<div></div>',
        footerTemplate: `
            <div style="font-size: 9px; text-align: center; width: 100%; color: #666; font-family: monospace;">
                <span class="pageNumber"></span> / <span class="totalPages"></span>
            </div>
        `
    });

    console.log('✅ PDF generado exitosamente\n');

    // Clean up
    await fs.unlink(tempHtmlPath);
    await browser.close();

    // Get file stats
    const stats = await fs.stat(pdfPath);
    const fileSizeMB = (stats.size / (1024 * 1024)).toFixed(2);

    console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
    console.log('✨ PDF GENERADO EXITOSAMENTE ✨');
    console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
    console.log(`📁 Archivo: CTG-One-Audit-Documentation.pdf`);
    console.log(`📊 Tamaño: ${fileSizeMB} MB`);
    console.log(`📍 Ubicación: ${pdfPath}`);
    console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n');
}

// Run the function
generateAuditPDF().catch(error => {
    console.error('❌ Error generando PDF:', error);
    process.exit(1);
});
