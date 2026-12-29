add("rock1", "boulder_01", .016, 1024, tall=1); add("rock2", "namaqualand_boulder_03", .014, 1024, tall=1); add("rock3", "namaqualand_boulder_04", .014, 1024, tall=1); add("rock4", "namaqualand_boulder_06", .008, 1024, tall=1); add("rock5", "namaqualand_boulder_02", .01, 1024, tall=1); add("rock6", "namaqualand_boulder_05", .012, 512, tall=1)
for k, n in enumerate((0, 3, 4)): add(f"moss{k + 1}", "rock_moss_set_01", .1, 1024, tall=1, only=[n])
for k, n in enumerate(("01", "03", "05", "07")): add(f"moon{k + 1}", f"moon_rock_{n}", .09, 512, tall=1)
