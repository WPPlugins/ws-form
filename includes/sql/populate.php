<?php

	// Data population
	global $wpdb;

	// Delete existing table
	$sql = "DELETE FROM $table_name;";
	$wpdb->query($sql);

	// Run through each table data
	foreach($data_array as $id => $data) {

		// Insert
		$data['id'] = $id;
		$data_format[] = '%d';
		$insert_count = $wpdb->insert($table_name, $data, $data_format);
		if($insert_count === false) {

			echo "Error inserting data: $table_name (ID: $id)\n";
		}
	}
