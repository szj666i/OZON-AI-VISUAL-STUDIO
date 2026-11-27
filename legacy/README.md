# Legacy prototype archive

This directory is reserved for the existing standalone Taiji Image Studio code that will be brought under Git version control and refactored into the Ozon AI Visual Studio image-generation module.

## Current state

- The uploaded source archive is `taiji-image-studio-php.zip`.
- Its README and PHP source were reviewed during project setup.
- All PHP files passed `php -l` syntax checks.
- The archive itself and extracted PHP files have **not yet been committed to this repository**. They remain available as an attachment in the original ChatGPT conversation.

## Planned migration

1. Import the source files here without runtime data, API credentials, SQLite databases, or generated images.
2. Preserve the original version as a baseline before refactoring.
3. Extract the Taiji API client, prompt construction, queue/worker, image storage, and generation-history responsibilities into reusable modules.
4. Integrate those modules with Ozon product sync, review, and image-upload workflows.

Do not place `.env`, `storage/app.sqlite`, user uploads, or generated images in Git.
