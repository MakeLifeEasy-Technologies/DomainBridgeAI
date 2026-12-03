# BHASHA SETU Feature Backlog, User Stories & Prototype Development Roadmap

## Purpose

This document converts the current prototype direction into a structured development backlog. The priorities separate core translation quality from classroom features, offline deployment, and later-stage analytics.

- P0 - Core: strengthen the working translation and language-quality foundation.
- P1 - Classroom: add speech and teacher content tools.
- P2 - Deployment: offline/mobile/multi-language expansion.
- P3 - Scale: assessment, personalization, feedback, and analytics.

---

## 1. Feature & User-Story Backlog

### P0 - Core Translation & Language Quality

#### Feature: Education-Aware Translation
- User Story: As a teacher, I want to enter Hindi educational text and receive Santali output so that I can teach students in their mother tongue.
- User Story: As a teacher, I want FLN terminology to be translated consistently so that educational meaning is preserved.

#### Feature: Translation Review
- User Story: As a teacher, I want to know whether the translation model is available before starting a lesson so that failures are not mistaken for translations.
- User Story: As a teacher or native speaker, I want to correct an inaccurate translation so that it can be improved and reused.

#### Feature: Native-Speaker Validation
- User Story: As a language expert, I want to approve, reject, or edit translation pairs so that only verified language data enters the system.

#### Feature: FLN Glossary
- User Story: As an admin, I want to maintain terms for mathematics, literacy, classroom instructions, colours, numbers, and other FLN concepts so that translations remain education-specific.
- User Story: As an admin, I want separate Santali, Mundari, and Ho language packs so that languages can be added without redesigning the application.

#### Feature: Model Status
- User Story: As a teacher, I want clear visibility into whether a model is available, ready, or degraded so that lesson workflows remain reliable.

### P1 - Classroom Experience

#### Feature: Hindi Speech Input / ASR
- User Story: As a teacher, I want to speak Hindi instead of typing so that classroom interaction is faster.

#### Feature: Santali Text-to-Speech
- User Story: As a student, I want to hear translated content in my mother tongue so that I can understand pronunciation and instructions.

#### Feature: Two-Way Voice Translation
- User Story: As a teacher, I want Hindi <-> tribal-language voice translation so that I can communicate interactively with students.

#### Feature: Bilingual Lesson Generator
- User Story: As a teacher, I want Hindi and tribal-language lesson scripts based on grade and topic so that I can prepare classes quickly.
- User Story: As a teacher, I want to edit AI-generated lessons before using them so that unsuitable content is not delivered directly to students.

#### Feature: Worksheet Generator
- User Story: As a teacher, I want automatically generated bilingual worksheets so that students can practise what they learn.

#### Feature: Flashcard Generator
- User Story: As a teacher, I want visual bilingual flashcards for numbers, objects, animals, colours, and words so that younger children learn visually.

#### Feature: NIPUN / FLN Mapping
- User Story: As a teacher, I want generated content mapped to grade and learning outcome so that activities remain curriculum relevant.

#### Feature: Teacher Content Review
- User Story: As a teacher, I want the ability to review and adjust AI-generated classroom material before it is used.

#### Feature: Download / Print
- User Story: As a teacher, I want worksheets and lesson material exported as PDF so that they can be printed or shared.

### P2 - Offline Deployment & Language Expansion

#### Feature: Offline Model Package
- User Story: As a teacher in a low-connectivity school, I want downloaded language models and content to work locally so that teaching does not stop when internet access disappears.

#### Feature: Offline Content Library
- User Story: As a teacher, I want previously downloaded lessons, audio, worksheets, and flashcards accessible without internet.

#### Feature: Background Synchronisation
- User Story: As a teacher, I want new content and language-pack updates to sync whenever connectivity becomes available.

#### Feature: Android Application
- User Story: As a teacher, I want BHASHA SETU on a low-cost Android tablet so that it can be used directly inside classrooms.

#### Feature: Mundari Support
- User Story: As a Mundari-speaking student, I want learning content in Mundari so that I can learn in my home language.

#### Feature: Ho Support
- User Story: As a Ho-speaking student, I want learning content in Ho so that the platform serves my classroom too.

#### Feature: Language Auto-Selection
- User Story: As a teacher, I want my class's preferred language saved so that I do not repeatedly configure it.

#### Feature: Teacher Dashboard
- User Story: As a teacher, I want one dashboard containing lessons, translation, worksheets, flashcards, and recent content.

#### Feature: Student Profiles
- User Story: As a teacher, I want basic student and class profiles so that learning activities can be organised by grade and class.

#### Feature: Learning Progress
- User Story: As a teacher, I want to record activity and assessment performance so that I can monitor learning progress.

### P3 - Learning Intelligence & Scale

#### Feature: Bilingual Assessment Generator
- User Story: As a teacher, I want AI-generated questions in Hindi and the student's mother tongue to conduct quick assessments.

#### Feature: Difficulty Adaptation
- User Story: As a teacher, I want activities at easy, medium, and advanced levels so that content matches student ability.

#### Feature: Image-Based Learning
- User Story: As a student, I want pictures associated with regional-language words so that concepts are easier to understand.

#### Feature: Pronunciation Support
- User Story: As a student, I want to tap a word and hear its pronunciation so that I can practise vocabulary.

#### Feature: Teacher Feedback
- User Story: As a teacher, I want to report wrong translations, pronunciation, or inappropriate examples so that the system continuously improves.

#### Feature: Analytics Dashboard
- User Story: As an administrator, I want statistics for translations, languages, validated entries, and usage so that deployment can be evaluated.

#### Feature: Language-Pack Maturity Score
- User Story: As an administrator, I want to see whether a language pack is experimental, validated, or deployment-ready so that unreliable models are not treated as production-ready.

---

## 2. Primary End-to-End User Story

As a Hindi-speaking primary-school teacher, I want to select my class, grade, subject and tribal language, speak or enter a Hindi lesson, receive validated mother-tongue text and audio, generate bilingual worksheets and flashcards, and use the resources even with unreliable connectivity, so that I can effectively teach children whose home language I do not speak.

---

## 3. Target Classroom Flow

Teacher Login -> Select Grade / Subject -> Select Santali / Mundari / Ho -> Choose FLN Outcome -> Enter or Speak Hindi -> AI Translation -> Glossary Validation -> Tribal-Language Text -> Audio Output -> Generate Lesson -> Worksheet & Flashcards -> Teacher Review -> Student Activity -> Assessment -> Progress Saved

---

## 4. Language-Quality Improvement Loop

AI Translation -> Teacher Flags Error -> Native Speaker Reviews -> Approve / Edit -> Validated Dataset -> Glossary Update -> Future Model Improvement

---

## 5. Recommended Development Sequence

| Stage | Development Target | Definition of Progress |
| --- | --- | --- |
| 1 | Stabilize Santali translation | Make Hindi-to-Santali translation reliable, handle failures clearly, and verify representative FLN examples. |
| 2 | Integrate glossary into translation | Use education-specific terminology consistently rather than treating the glossary as a separate database feature. |
| 3 | Complete native-speaker validation | Create a usable approve/edit/reject workflow and retain validated translation pairs. |
| 4 | Add Hindi ASR | Allow teachers to speak Hindi and convert speech into text before translation. |
| 5 | Add Santali TTS | Generate spoken Santali output for classroom use and pronunciation support. |
| 6 | Generate worksheets and flashcards | Turn validated translated content into reusable teacher resources. |
| 7 | Package for offline use | Cache or quantize required models and content for local operation, then test on low-resource Android hardware. |
| 8 | Expand to Mundari and Ho | Extend the validated workflow to additional tribal languages with community review. |

---

## Prototype Scope Note

The current prototype should distinguish implemented capabilities from roadmap items. Santali text translation, backend/API foundations, persistence, glossary/data management, and validation tooling form the present foundation. ASR, TTS, full offline Android packaging, and broader language deployment should be presented as further-development targets until they are implemented and tested.
