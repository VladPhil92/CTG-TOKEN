const { chromium } = require('playwright');
const path = require('path');
const fs = require('fs');

async function generateInformeCompletoES() {
  console.log('🚀 Generando Informe Técnico Completo en Español...\n');
  
  const htmlPath = path.resolve(__dirname, '../ctg-one-informe-completo-es.html');
  const pdfPath = path.resolve(__dirname, '../CTG-One-Informe-Tecnico-Completo-ES.pdf');
  
  if (!fs.existsSync(htmlPath)) {
    console.error('❌ Error: ctg-one-informe-completo-es.html no encontrado!');
    process.exit(1);
  }
  
  console.log('📄 Archivo HTML:', htmlPath);
  console.log('📄 PDF de Salida:', pdfPath);
  console.log('\n⏳ Iniciando navegador...');
  
  const browser = await chromium.launch({
    headless: true
  });
  
  console.log('✅ Navegador iniciado');
  console.log('⏳ Cargando informe...');
  
  const page = await browser.newPage();
  
  await page.setViewportSize({ width: 1920, height: 1080 });
  
  await page.goto(`file://${htmlPath}`, {
    waitUntil: 'networkidle'
  });
  
  console.log('✅ Página cargada');
  console.log('⏳ Esperando renderizado completo...');
  
  await page.waitForTimeout(2000);
  
  console.log('✅ Página renderizada');
  console.log('⏳ Generando PDF...');
  
  await page.pdf({
    path: pdfPath,
    format: 'A4',
    printBackground: true,
    margin: {
      top: '25mm',
      right: '25mm',
      bottom: '25mm',
      left: '25mm'
    },
    displayHeaderFooter: false,
    preferCSSPageSize: true
  });
  
  console.log('✅ PDF generado exitosamente!');
  
  await browser.close();
  
  const stats = fs.statSync(pdfPath);
  const fileSizeInBytes = stats.size;
  const fileSizeInMB = (fileSizeInBytes / (1024 * 1024)).toFixed(2);
  
  console.log('\n' + '='.repeat(60));
  console.log('🎉 Informe Técnico Completo Generado!');
  console.log('='.repeat(60));
  console.log(`\n📄 Archivo: ${path.basename(pdfPath)}`);
  console.log(`📁 Ubicación: ${pdfPath}`);
  console.log(`📊 Tamaño: ${fileSizeInMB} MB`);
  console.log(`\n✨ ¡Tu informe técnico completo en español está listo!`);
  console.log(`\n📋 Contenido del Informe:`);
  console.log(`   01. Resumen Ejecutivo`);
  console.log(`   02. Especificaciones del Token`);
  console.log(`   03. Información de Despliegue`);
  console.log(`   04. Detalles del Contrato Inteligente`);
  console.log(`   05. Optimización de Gas y Rendimiento`);
  console.log(`   06. Pruebas y Aseguramiento de Calidad`);
  console.log(`   07. Tokenomics y Distribución`);
  console.log(`   08. Ecosistema CTG`);
  console.log(`   09. Características de Seguridad`);
  console.log(`   10. Integración con MetaMask`);
  console.log(`   11. Hoja de Ruta`);
  console.log(`   12. Documentación Técnica`);
  console.log(`\n✅ Formato profesional, minimalista y formal!\n`);
}

generateInformeCompletoES().catch(error => {
  console.error('\n❌ Error generando informe:');
  console.error(error);
  process.exit(1);
});
