package main

# Prohibit broad write permissions in workflow definitions.
deny contains msg if {
  some path, value
  walk(input, [path, value])
  value == "write-all"
  msg := sprintf("No se permite permissions: write-all (ruta: %v)", [path])
}

# Prohibit the risky pull_request_target trigger in this project.
deny contains msg if {
  some path, value
  walk(input, [path, value])
  value == "pull_request_target"
  msg := sprintf("No se permite pull_request_target (ruta: %v)", [path])
}
