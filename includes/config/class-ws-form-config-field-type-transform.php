<?php

	// Exit if accessed directly
	if ( ! defined( 'ABSPATH' ) ) {
		exit;
	}

	class WS_Form_Config_Field_Type_Transform {

		// From type, then to type, then the methods to run
		public static function get_transforms() {

			return array(

				'text' => array(

					'email'		=>	array('pattern', 'conditional'),
					'url'		=>	array('conditional'),
					'tel'		=>	array('pattern', 'conditional'),
					'search'	=>	array(),
					'textarea'	=>	array('conditional'),
					'number'	=>	array('conditional'),
					'datetime'	=>	array('conditional'),
					'color'		=>	array('conditional'),
					'hidden'	=>	array('conditional'),
					'range'		=>	array('conditional'),
					'rating'	=>	array('conditional'),
					'price'		=>	array('conditional')
				),

				'email' => array(

					'text'		=>	array('pattern', 'conditional'),
					'url'		=>	array('pattern', 'conditional'),
					'tel'		=>	array('pattern', 'conditional'),
					'search'	=>	array('pattern', 'conditional'),
					'textarea'	=>	array('conditional'),
					'number'	=>	array('conditional'),
					'datetime'	=>	array('conditional'),
					'color'		=>	array('conditional'),
					'hidden'	=>	array('conditional'),
					'range'		=>	array('conditional'),
					'rating'	=>	array('conditional'),
					'price'		=>	array('conditional')
				),

				'url' => array(

					'text'		=>	array('conditional'),
					'email'		=>	array('pattern', 'conditional'),
					'tel'		=>	array('pattern', 'conditional'),
					'search'	=>	array('conditional'),
					'textarea'	=>	array('conditional'),
					'number'	=>	array('conditional'),
					'datetime'	=>	array('conditional'),
					'color'		=>	array('conditional'),
					'hidden'	=>	array('conditional'),
					'range'		=>	array('conditional'),
					'rating'	=>	array('conditional'),
					'price'		=>	array('conditional')
				),

				'tel' => array(

					'text'		=>	array('pattern', 'conditional'),
					'email'		=>	array('pattern', 'conditional'),
					'url'		=>	array('pattern', 'conditional'),
					'search'	=>	array('pattern', 'conditional'),
					'textarea'	=>	array('conditional'),
					'number'	=>	array('conditional'),
					'datetime'	=>	array('conditional'),
					'color'		=>	array('conditional'),
					'hidden'	=>	array('conditional'),
					'range'		=>	array('conditional'),
					'rating'	=>	array('conditional'),
					'price'		=>	array('conditional')
				),

				'search' => array(

					'text'		=>	array(),
					'email'		=>	array('pattern', 'conditional'),
					'url'		=>	array('conditional'),
					'tel'		=>	array('pattern', 'conditional'),
					'textarea'	=>	array('conditional'),
					'number'	=>	array('conditional'),
					'datetime'	=>	array('conditional'),
					'color'		=>	array('conditional'),
					'hidden'	=>	array('conditional'),
					'range'		=>	array('conditional'),
					'rating'	=>	array('conditional'),
					'price'		=>	array('conditional')
				),

				'textarea' => array(

					'text'		=>	array('conditional'),
					'email'		=>	array('conditional'),
					'url'		=>	array('conditional'),
					'tel'		=>	array('conditional'),
					'search'	=>	array('conditional'),
					'number'	=>	array('conditional'),
					'datetime'	=>	array('conditional'),
					'color'		=>	array('conditional'),
					'hidden'	=>	array('conditional'),
					'range'		=>	array('conditional'),
					'rating'	=>	array('conditional'),
					'price'		=>	array('conditional')
				),

				'number' => array(

					'text'		=>	array('conditional'),
					'email'		=>	array('conditional'),
					'url'		=>	array('conditional'),
					'tel'		=>	array('conditional'),
					'search'	=>	array('conditional'),
					'textarea'	=>	array('conditional'),
					'datetime'	=>	array('conditional'),
					'color'		=>	array('conditional'),
					'hidden'	=>	array('conditional'),
					'range'		=>	array('conditional'),
					'rating'	=>	array('conditional'),
					'price'		=>	array('conditional')
				),

				'range' => array(

					'text'		=>	array('conditional'),
					'email'		=>	array('conditional'),
					'url'		=>	array('conditional'),
					'tel'		=>	array('conditional'),
					'search'	=>	array('conditional'),
					'textarea'	=>	array('conditional'),
					'number'	=>	array('conditional'),
					'datetime'	=>	array('conditional'),
					'color'		=>	array('conditional'),
					'hidden'	=>	array('conditional'),
					'rating'	=>	array('conditional'),
					'price'		=>	array('conditional')
				),

				'rating' => array(

					'text'		=>	array('conditional'),
					'email'		=>	array('conditional'),
					'url'		=>	array('conditional'),
					'tel'		=>	array('conditional'),
					'search'	=>	array('conditional'),
					'textarea'	=>	array('conditional'),
					'number'	=>	array('conditional'),
					'datetime'	=>	array('conditional'),
					'color'		=>	array('conditional'),
					'hidden'	=>	array('conditional'),
					'range'		=>	array('conditional'),
					'price'		=>	array('conditional')
				),

				'datetime' => array(

					'text'		=>	array('conditional'),
					'email'		=>	array('conditional'),
					'url'		=>	array('conditional'),
					'tel'		=>	array('conditional'),
					'search'	=>	array('conditional'),
					'textarea'	=>	array('conditional'),
					'number'	=>	array('conditional'),
					'color'		=>	array('conditional'),
					'hidden'	=>	array('conditional'),
					'range'		=>	array('conditional'),
					'rating'	=>	array('conditional'),
					'price'		=>	array('conditional')
				),

				'color' => array(

					'text'		=>	array('conditional'),
					'email'		=>	array('conditional'),
					'url'		=>	array('conditional'),
					'tel'		=>	array('conditional'),
					'search'	=>	array('conditional'),
					'textarea'	=>	array('conditional'),
					'number'	=>	array('conditional'),
					'datetime'	=>	array('conditional'),
					'hidden'	=>	array('conditional'),
					'range'		=>	array('conditional'),
					'rating'	=>	array('conditional'),
					'price'		=>	array('conditional')
				),

				'hidden' => array(

					'text'		=>	array('conditional'),
					'email'		=>	array('conditional'),
					'url'		=>	array('conditional'),
					'tel'		=>	array('conditional'),
					'search'	=>	array('conditional'),
					'textarea'	=>	array('conditional'),
					'number'	=>	array('conditional'),
					'datetime'	=>	array('conditional'),
					'color'		=>	array('conditional'),
					'range'		=>	array('conditional'),
					'rating'	=>	array('conditional'),
					'price'		=>	array('conditional')
				),

				'price' => array(

					'text'		=>	array('conditional'),
					'email'		=>	array('conditional'),
					'url'		=>	array('conditional'),
					'tel'		=>	array('conditional'),
					'search'	=>	array('conditional'),
					'textarea'	=>	array('conditional'),
					'number'	=>	array('conditional'),
					'datetime'	=>	array('conditional'),
					'color'		=>	array('conditional'),
					'hidden'	=>	array('conditional'),
					'range'		=>	array('conditional'),
					'rating'	=>	array('conditional')
				),

				'select' => array(

					'checkbox'	=>	array('data_grid', 'conditional', 'variables'),
					'radio'		=>	array('data_grid', 'single_default', 'conditional', 'variables'),
				),

				'checkbox' => array(

					'select'	=>	array('data_grid', 'conditional', 'variables'),
					'radio'		=>	array('data_grid', 'single_default', 'conditional', 'variables'),
				),

				'radio' => array(

					'select'	=>	array('data_grid', 'conditional', 'variables'),
					'checkbox'	=>	array('data_grid', 'conditional', 'variables'),
				),
			);
		}
	}
