-- Añade los datos editoriales del formato electrónico y el número de páginas.
-- Ejecutar una sola vez sobre la base de datos puntodidot.

ALTER TABLE `libros`
  ADD COLUMN IF NOT EXISTS `isbn_ebook` varchar(20) DEFAULT NULL AFTER `isbn`,
  ADD COLUMN IF NOT EXISTS `paginas` int(11) DEFAULT NULL AFTER `isbn_ebook`;

ALTER TABLE `libros`
  ADD UNIQUE KEY IF NOT EXISTS `isbn_ebook` (`isbn_ebook`);
