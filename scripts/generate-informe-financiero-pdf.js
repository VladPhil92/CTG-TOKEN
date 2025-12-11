const { chromium } = require('playwright');
const path = require('path');
const fs = require('fs');

async function generateFinancialReportPDF() {
    console.log('🚀 Generating CTG One Financial Investment Report PDF...\n');

    const browser = await chromium.launch({ headless: true });

    try {
        const page = await browser.newPage();
        const htmlPath = path.join(__dirname, '..', 'informe-financiero-inversion.html');
        
        // Read and modify HTML to use absolute path for logo
        let htmlContent = fs.readFileSync(htmlPath, 'utf-8');
        const logoPath = path.join(__dirname, '..', 'CTGLOGO.jpeg');
        const logoUri = 'file://' + logoPath;
        
        // Replace the img src with absolute file path
        htmlContent = htmlContent.replace(
            /src="data:image\/jpeg;base64,[^"]*"/,
            `src="${logoUri}"`
        );
        
        // Write temporary HTML file
        const tempHtmlPath = path.join(__dirname, '..', 'temp-informe.html');
        fs.writeFileSync(tempHtmlPath, htmlContent);

        console.log('📄 Loading HTML file...');
        await page.goto(`file://${tempHtmlPath}`, { waitUntil: 'networkidle', timeout: 30000 });

        // Wait for charts to render
        console.log('📊 Rendering charts...');
        await page.waitForFunction(() => {
            const charts = document.querySelectorAll('canvas');
            return charts.length >= 5; // We have 5 charts in total
        }, { timeout: 10000 });

        // Additional wait to ensure all charts are fully rendered
        await page.waitForTimeout(2000);

        console.log('🎨 Generating PDF...');
        const pdfPath = path.join(__dirname, '..', 'CTG-One-Informe-Financiero-Inversion.pdf');
        
        await page.pdf({
            path: pdfPath,
            format: 'A4',
            printBackground: true,
            margin: { top: '20mm', right: '20mm', bottom: '20mm', left: '20mm' },
            displayHeaderFooter: false,
            preferCSSPageSize: true
        });

        console.log('✅ PDF generated successfully!');
        console.log(`📍 Location: ${pdfPath}\n`);

        // Get file size
        const stats = fs.statSync(pdfPath);
        const fileSizeInMB = (stats.size / (1024 * 1024)).toFixed(2);
        console.log(`📦 File size: ${fileSizeInMB} MB`);
        
        // Clean up temp file
        if (fs.existsSync(tempHtmlPath)) {
            fs.unlinkSync(tempHtmlPath);
        }

    } catch (error) {
        console.error('❌ Error generating PDF:', error.message);
        throw error;
    } finally {
        await browser.close();
    }
}

generateFinancialReportPDF()
    .then(() => {
        console.log('\n🎉 Process completed successfully!');
        process.exit(0);
    })
    .catch((error) => {
        console.error('\n💥 Process failed:', error);
        process.exit(1);
    });
