package client

import "embed"

//go:embed data/*.json data/*.txt data/*.tsv index.html lib/*.js style/*.css style/*.svg
var Files embed.FS
