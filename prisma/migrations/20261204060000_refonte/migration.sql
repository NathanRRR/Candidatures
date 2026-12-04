-- Refonte : on repart de zero. Seule la table User est conservee.
DROP TABLE IF EXISTS `PieceJointe`, `Entretien`, `Relance`, `Contact`, `Application`;

-- CreateTable
CREATE TABLE `Application` (
    `id` VARCHAR(191) NOT NULL,
    `entreprise` VARCHAR(191) NOT NULL,
    `poste` VARCHAR(191) NOT NULL,
    `statut` ENUM('A_POSTULER', 'POSTULE', 'ENTRETIENS', 'OFFRE', 'CLOSE') NOT NULL DEFAULT 'A_POSTULER',
    `motifCloture` ENUM('REFUS', 'ABANDON', 'SANS_REPONSE') NULL,
    `lienOffre` VARCHAR(2048) NULL,
    `texteOffre` MEDIUMTEXT NULL,
    `localisation` VARCHAR(191) NULL,
    `teletravail` ENUM('OUI', 'NON', 'HYBRIDE') NULL,
    `typeContrat` ENUM('CDI', 'CDD', 'FREELANCE', 'STAGE', 'ALTERNANCE') NULL,
    `salaireMin` INTEGER NULL,
    `salaireMax` INTEGER NULL,
    `dateCandidature` DATE NULL,
    `dateLimite` DATE NULL,
    `notes` TEXT NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
-- CreateTable
CREATE TABLE `Relance` (
    `id` VARCHAR(191) NOT NULL,
    `applicationId` VARCHAR(191) NOT NULL,
    `date` DATE NOT NULL,
    `note` TEXT NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
-- CreateTable
CREATE TABLE `Entretien` (
    `id` VARCHAR(191) NOT NULL,
    `applicationId` VARCHAR(191) NOT NULL,
    `dateHeure` DATETIME(3) NOT NULL,
    `type` ENUM('TELEPHONE', 'VISIO', 'PRESENTIEL') NOT NULL,
    `compteRendu` TEXT NULL,
    `prochaineEtape` VARCHAR(191) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
-- CreateTable
CREATE TABLE `Contact` (
    `id` VARCHAR(191) NOT NULL,
    `applicationId` VARCHAR(191) NOT NULL,
    `nom` VARCHAR(191) NOT NULL,
    `role` VARCHAR(191) NULL,
    `email` VARCHAR(191) NULL,
    `telephone` VARCHAR(191) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
-- CreateTable
CREATE TABLE `Document` (
    `id` VARCHAR(191) NOT NULL,
    `applicationId` VARCHAR(191) NOT NULL,
    `nomFichier` VARCHAR(191) NOT NULL,
    `type` ENUM('CV', 'LETTRE_MOTIVATION', 'AUTRE') NOT NULL,
    `cheminFichier` VARCHAR(191) NOT NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
-- AddForeignKey
ALTER TABLE `Relance` ADD CONSTRAINT `Relance_applicationId_fkey` FOREIGN KEY (`applicationId`) REFERENCES `Application`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;
-- AddForeignKey
ALTER TABLE `Entretien` ADD CONSTRAINT `Entretien_applicationId_fkey` FOREIGN KEY (`applicationId`) REFERENCES `Application`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;
-- AddForeignKey
ALTER TABLE `Contact` ADD CONSTRAINT `Contact_applicationId_fkey` FOREIGN KEY (`applicationId`) REFERENCES `Application`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;
-- AddForeignKey
ALTER TABLE `Document` ADD CONSTRAINT `Document_applicationId_fkey` FOREIGN KEY (`applicationId`) REFERENCES `Application`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

