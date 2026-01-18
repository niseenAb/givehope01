const OpenAI = require('openai');
const fs = require('fs');
const path = require('path');

// Initialize OpenAI client
const openai = new OpenAI({
  apiKey: process.env.OPENAI_API_KEY
});

/**
 * Document type mappings from field names to expected document descriptions
 * This maps the Arabic document names to English descriptions for OpenAI
 */
const documentTypeDescriptions = {
  // Education documents
  'صورة عن الهوية الشخصية': 'national ID card or identity document',
  'إثبات قيد من المؤسسة التعليمية': 'educational institution enrollment certificate',
  'كشف علامات آخر فصل دراسي': 'academic transcript or grade report',
  'فاتورة الرسوم الدراسية': 'tuition fee invoice or bill',
  'شهادة دخل الأسرة أو إثبات الحالة المادية': 'family income certificate or financial status proof',
  
  // Health documents
  'تقرير طبي مفصل من الطبيب المعالج': 'detailed medical report from doctor',
  'فواتير العلاج أو تقدير التكاليف': 'medical treatment invoices or cost estimates',
  'نتائج الفحوصات والتحاليل الطبية': 'medical test results or lab reports',
  'وصفة طبية (إن وجدت)': 'medical prescription',
  'وصفة طبية': 'medical prescription',
  'شهادة دخل الأسرة': 'family income certificate',
  
  // Living documents
  'إثبات العنوان السكني (فاتورة كهرباء/ماء)': 'proof of residence like utility bill',
  'عقد الإيجار (إن وجد)': 'rental agreement or lease contract',
  'عقد الإيجار': 'rental agreement or lease contract',
  'كشف عائلي أو ما يثبت عدد أفراد الأسرة': 'family record or family composition document',
  'كشف عائلي': 'family record document',
  'فواتير أو تقديرات تكاليف الاحتياجات المطلوبة': 'invoices or cost estimates for required needs',
  
  // Sponsorship documents
  'صورة عن هوية المستفيد': 'beneficiary ID card or identity document',
  'صورة شخصية للمستفيد': 'personal photo of beneficiary',
  'شهادة ميلاد المستفيد': 'birth certificate of beneficiary',
  'شهادة ميلاد': 'birth certificate',
  'تقرير اجتماعي عن الحالة': 'social report about the case',
  'شهادة دخل الأسرة أو الكفيل الحالي': 'family or current sponsor income certificate',
  'صورة عن هوية اليتيم': 'orphan ID card or identity document',
  'صورة شخصية لليتيم': 'personal photo of orphan',
  'شهادة ميلاد اليتيم': 'orphan birth certificate',
  'شهادة وفاة الوالد/الوالدة': 'death certificate of parent',
  'صورة عن هوية الوصي/الكفيل الحالي': 'guardian or current sponsor ID card',
  'تقرير اجتماعي عن حالة اليتيم': 'social report about orphan case',
  'صورة عن هوية رب الأسرة': 'head of family ID card',
  'كشف عائلي يثبت عدد أفراد الأسرة': 'family record proving number of family members',
  'شهادات ميلاد الأطفال': 'children birth certificates',
  'إثبات العنوان السكني': 'proof of residence',
  'تقرير اجتماعي عن حالة الأسرة': 'social report about family case',
  'شهادات طبية (لكبار السن أو ذوي الاحتياجات الخاصة - إن وجد)': 'medical certificates for elderly or special needs',
  'شهادات طبية': 'medical certificates',
  'فواتير أو كشوفات المصاريف الشهرية': 'monthly expense invoices or statements',
  'صورة عن هوية الطالب': 'student ID card',
  'صورة شخصية للطالب': 'personal photo of student',
  'شهادة ميلاد الطالب': 'student birth certificate',
  'قبول جامعي أو ما يثبت التخصص الدراسي': 'university acceptance or proof of academic major',
  'تقرير اجتماعي عن الحالة المالية للطالب': 'social report about student financial situation',
  'شهادة حسن سيرة وسلوك من المؤسسة التعليمية': 'good conduct certificate from educational institution',
  'صورة عن هوية المريض': 'patient ID card',
  'صورة شخصية للمريض': 'personal photo of patient',
  'نتائج الفحوصات والتحاليل الطبية': 'medical test results and lab reports',
  'وصفة طبية موثقة': 'documented medical prescription',
  'تقرير اجتماعي عن حالة المريض': 'social report about patient case',
  'خطة علاجية من المستشفى أو المركز الطبي': 'treatment plan from hospital or medical center',
  'إثبات القيد التعليمي (إن كان طالباً)': 'educational enrollment proof if student',
  'تقارير طبية (إن كانت هناك احتياجات صحية)': 'medical reports if health needs exist',
  'تقارير طبية': 'medical reports',
  'تقرير اجتماعي شامل عن الحالة': 'comprehensive social report about the case',
  'فواتير وكشوفات للاحتياجات المختلفة': 'invoices and statements for various needs',
  'أي مستندات أخرى تدعم الطلب': 'any other supporting documents',
  
  // Emergency documents
  'تقرير من الجهات المختصة (شرطة، دفاع مدني، إلخ)': 'report from authorities like police or civil defense',
  'صور توثيقية للحادث/الطارئ': 'documentary photos of incident or emergency',
  'شهادات طبية (إن وجدت)': 'medical certificates if available',
  'أي مستندات داعمة أخرى': 'any other supporting documents',
  
  // Other documents
  'مستندات توضح طبيعة الطلب': 'documents explaining the nature of request',
  'فواتير أو تقديرات تكاليف': 'invoices or cost estimates'
};

/**
 * Extract expected document type from field name
 * @param {string} fieldName - The form field name (e.g., 'document_education_صورة_عن_الهوية_الشخصية_0')
 * @param {string} documentName - The original document name from data attribute
 * @returns {string} - Expected document type description
 */
function getExpectedDocumentType(fieldName, documentName) {
  console.log(`Processing field: ${fieldName}`);
  
  // First try to get from documentName if available
  if (documentName && documentTypeDescriptions[documentName]) {
    console.log(`Found exact match from documentName: ${documentName} -> ${documentTypeDescriptions[documentName]}`);
    return documentTypeDescriptions[documentName];
  }
  
  // Try to extract document name from field name
  // Field format: document_requestType_sanitizedDocName_index
  // e.g., document_education_صورة_عن_الهوية_الشخصية_0
  const fieldParts = fieldName.split('_');
  
  if (fieldParts.length > 3) {
    // Remove 'document', requestType, and index to get the sanitized document name
    const sanitizedDocName = fieldParts.slice(2, -1).join('_');
    console.log(`Extracted sanitized document name: ${sanitizedDocName}`);
    
    // Try exact match first (for fields with Arabic characters preserved)
    const reconstructedName = sanitizedDocName.replace(/_/g, ' ');
    if (documentTypeDescriptions[reconstructedName]) {
      console.log(`Found exact match with space replacement: ${reconstructedName} -> ${documentTypeDescriptions[reconstructedName]}`);
      return documentTypeDescriptions[reconstructedName];
    }
    
    // Try to match against our document type descriptions
    for (const [arabicName, englishDescription] of Object.entries(documentTypeDescriptions)) {
      const sanitizedArabicName = arabicName.replace(/[^a-zA-Z0-9\u0600-\u06FF]/g, '_');
      
      // Check for exact match
      if (sanitizedDocName === sanitizedArabicName) {
        console.log(`Found exact sanitized match: ${arabicName} -> ${englishDescription}`);
        return englishDescription;
      }
      
      // Check for partial match (contains)
      if (sanitizedDocName.includes(sanitizedArabicName) || sanitizedArabicName.includes(sanitizedDocName)) {
        console.log(`Found partial match: ${arabicName} -> ${englishDescription}`);
        return englishDescription;
      }
      
      // Try fuzzy matching by checking if significant portion of characters match
      const matchScore = calculateMatchScore(sanitizedDocName, sanitizedArabicName);
      if (matchScore > 0.7) {  // 70% similarity threshold
        console.log(`Found fuzzy match (score: ${matchScore}): ${arabicName} -> ${englishDescription}`);
        return englishDescription;
      }
    }
  }
  
  console.log(`No specific match found, using category-based fallback for: ${fieldName}`);
  
  // Fallback to category-based determination
  if (fieldName.includes('document_education')) {
    return 'educational document (ID, enrollment certificate, transcript, tuition invoice, or income certificate)';
  } else if (fieldName.includes('document_health')) {
    return 'medical document (ID, medical report, treatment invoice, test results, or prescription)';
  } else if (fieldName.includes('document_living')) {
    return 'living support document (ID, utility bill, rental agreement, family record, or expense invoice)';
  } else if (fieldName.includes('document_sponsoring') || fieldName.includes('sponsorship')) {
    return 'sponsorship document (ID, photo, birth certificate, death certificate, family record, social report, or income certificate)';
  } else if (fieldName.includes('document_emergency')) {
    return 'emergency document (ID, authority report, photos, medical certificate, or supporting documents)';
  } else if (fieldName.includes('document_other') || fieldName.includes('other_document')) {
    return 'supporting document relevant to the request';
  }
  
  return 'official document';
}

/**
 * Calculate similarity score between two strings
 * @param {string} str1 - First string
 * @param {string} str2 - Second string
 * @returns {number} - Similarity score between 0 and 1
 */
function calculateMatchScore(str1, str2) {
  const len1 = str1.length;
  const len2 = str2.length;
  
  if (len1 === 0 || len2 === 0) return 0;
  
  // Count matching characters
  let matches = 0;
  const minLen = Math.min(len1, len2);
  
  for (let i = 0; i < minLen; i++) {
    if (str1[i] === str2[i]) {
      matches++;
    }
  }
  
  // Also check if one string contains significant portion of the other
  if (str1.includes(str2) || str2.includes(str1)) {
    return Math.max(0.8, matches / Math.max(len1, len2));
  }
  
  return matches / Math.max(len1, len2);
}

/**
 * Convert image to base64 for OpenAI Vision API
 * @param {string} filePath - Path to the file
 * @returns {Promise<string>} - Base64 encoded image
 */
async function convertImageToBase64(filePath) {
  try {
    const fileBuffer = fs.readFileSync(filePath);
    const base64Image = fileBuffer.toString('base64');
    const ext = path.extname(filePath).toLowerCase();
    
    // Determine mime type
    let mimeType = 'image/jpeg';
    if (ext === '.png') mimeType = 'image/png';
    else if (ext === '.jpg' || ext === '.jpeg') mimeType = 'image/jpeg';
    
    return `data:${mimeType};base64,${base64Image}`;
  } catch (error) {
    console.error('Error converting image to base64:', error);
    throw new Error('Failed to process image file');
  }
}

/**
 * Validate a document using OpenAI Vision API
 * @param {Object} file - The uploaded file object from multer
 * @param {string} expectedType - Expected document type description
 * @returns {Promise<Object>} - Validation result
 */
async function validateDocument(file, expectedType) {
  try {
    // Check if file exists
    if (!fs.existsSync(file.path)) {
      return {
        isValid: false,
        message: 'File not found',
        confidence: 0
      };
    }

    // Only process image files with OpenAI Vision
    const imageExtensions = ['.jpg', '.jpeg', '.png'];
    const fileExt = path.extname(file.originalname).toLowerCase();
    
    if (!imageExtensions.includes(fileExt)) {
      // For PDF and DOCX files, we'll skip AI validation and return valid
      // (These require different processing that can be added later)
      console.log(`Skipping AI validation for non-image file: ${file.originalname}`);
      return {
        isValid: true,
        message: 'Document accepted (non-image file)',
        confidence: 1,
        analysis: 'Non-image file accepted without AI validation'
      };
    }

    // Convert image to base64
    const base64Image = await convertImageToBase64(file.path);

    // Create prompt for OpenAI
    const prompt = `You are a document verification expert. Analyze this image and determine if it is a valid "${expectedType}".

Important guidelines:
- Check if the document appears to be an official or legitimate document
- Verify if the document type matches what is expected
- Look for signs of authenticity (official stamps, signatures, letterheads, etc.)
- Consider that documents may be in Arabic or English
- The document should be clear and legible

Respond in the following JSON format only:
{
  "isValid": true/false,
  "confidence": 0.0-1.0,
  "documentType": "identified document type",
  "reasoning": "brief explanation of your determination"
}`;

    // Call OpenAI Vision API
    const response = await openai.chat.completions.create({
      model: "gpt-4o-mini",
      messages: [
        {
          role: "user",
          content: [
            { type: "text", text: prompt },
            {
              type: "image_url",
              image_url: {
                url: base64Image
              }
            }
          ]
        }
      ],
      max_tokens: 500,
      temperature: 0.3
    });

    // Parse the response
    const content = response.choices[0].message.content;
    console.log('OpenAI Response:', content);
    
    // Extract JSON from response (handle markdown code blocks)
    let jsonMatch = content.match(/\{[\s\S]*\}/);
    if (!jsonMatch) {
      throw new Error('Invalid response format from OpenAI');
    }
    
    const analysis = JSON.parse(jsonMatch[0]);

    return {
      isValid: analysis.isValid,
      message: analysis.reasoning,
      confidence: analysis.confidence,
      analysis: `Document identified as: ${analysis.documentType}`,
      aiResponse: analysis
    };

  } catch (error) {
    console.error('Error validating document with OpenAI:', error);
    
    // If OpenAI validation fails, we'll return a warning but allow the document
    return {
      isValid: true,
      message: 'Document accepted (AI validation unavailable)',
      confidence: 0.5,
      error: error.message,
      warning: 'Could not perform AI validation, document accepted for manual review'
    };
  }
}

/**
 * Validate multiple documents
 * @param {Array} files - Array of uploaded file objects
 * @returns {Promise<Object>} - Validation results for all files
 */
async function validateDocuments(files) {
  const results = {
    allValid: true,
    documents: [],
    invalidDocuments: []
  };

  for (const file of files) {
    // Get the expected document type
    const documentName = file.fieldname; // This comes from the form field name
    const expectedType = getExpectedDocumentType(file.fieldname, file.documentName);
    
    console.log(`Validating document: ${file.originalname} (Expected: ${expectedType})`);
    
    // Validate the document
    const validationResult = await validateDocument(file, expectedType);
    
    const documentResult = {
      fieldName: file.fieldname,
      originalName: file.originalname,
      expectedType: expectedType,
      ...validationResult
    };
    
    results.documents.push(documentResult);
    
    // Track invalid documents
    if (!validationResult.isValid) {
      results.allValid = false;
      results.invalidDocuments.push({
        fileName: file.originalname,
        reason: validationResult.message
      });
    }
  }

  return results;
}

module.exports = {
  validateDocument,
  validateDocuments,
  getExpectedDocumentType
};
