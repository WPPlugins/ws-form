<?php

	// Exit if accessed directly
	if ( ! defined( 'ABSPATH' ) ) {
		exit;
	}

	class WS_Form_Diagnostic_Random_Text {

		public static function register($checks, $form, $check_id, $refresh, $context) {

			if(!is_array($checks)) { $checks = array(); }

			$checks[] = array(

				'id' => 'random_text',
				'group' => 'spam',
				'group_label' => __('Spam Protection', 'ws-form'),
				'label' => __('Random Text Detection', 'ws-form'),
				'callback' => array(__CLASS__, 'run'),
			);

			return $checks;
		}

		public static function run($form, $check, $refresh, $context) {

			$enabled = WS_Form_Common::get_object_meta_value($form, 'random_text', '');

			if($enabled === 'on') {

				return array(

					'status' => 'pass',
					'message' => __('Random Text Detection is enabled.', 'ws-form'),
				);
			}

			return array(

				'status' => 'recommended',
				'message' => __('Random Text Detection is not enabled.', 'ws-form'),
				'fix' => array(

					'type' => 'enable_meta',
					// phpcs:ignore WordPress.DB.SlowDBQuery.slow_db_query_meta_key
					'meta_key' => 'random_text',
					'label' => __('Enable Random Text Detection', 'ws-form'),
				),
			);
		}
	}

	add_filter('wsf_form_diagnostics', array('WS_Form_Diagnostic_Random_Text', 'register'), 10, 5);
