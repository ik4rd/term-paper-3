$pdf_mode = 1;
$out_dir = 'build';
$aux_dir = 'build';
$pdflatex = 'node render-diagrams.mjs && pdflatex -interaction=nonstopmode -halt-on-error -synctex=1 %O %S';
