<?php

	// Wizard category data population

	// Table data
	$data_array = array(

		1 => array(
			'label' 		=> 	'GDPR',
			'sort_index'	=>	100
		),

		2 => array(
			'label' 		=> 	'Popular',
			'sort_index'	=>	1
		),

		3 => array(
			'label' 		=> 	'E-Commerce',
			'sort_index'	=>	2
		)
	);

	// Table data format
	$data_format = array('%s', '%d'); 

	include 'populate.php';
