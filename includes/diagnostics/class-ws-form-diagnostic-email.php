<?php

	// Exit if accessed directly
	if ( ! defined( 'ABSPATH' ) ) {
		exit;
	}

	class WS_Form_Diagnostic_Email {

		const DELIVERY_URL = 'https://wsform.com/plugin-support/email_deliverability.php';
		const DELIVERY_RECIPIENT = 'check@wsformdiagnostics.com';

		public static function register($checks, $form, $check_id, $refresh, $context) {

			if(!is_array($checks)) { $checks = array(); }

			/* translators: %s: Action label */
			$default_group_label = sprintf(__('Action: %s', 'ws-form'), __('Send Email', 'ws-form'));

			$checks[] = array(

				'id' => 'email',
				'group' => 'email',
				'group_label' => $default_group_label,
				'label' => __('Send Email', 'ws-form'),
				'callback' => array(__CLASS__, 'run'),
			);

			return $checks;
		}

		public static function run($form, $check, $refresh, $context) {

			return array(

				'status' => 'upgrade',
				'message' => '',
			);
		}

	}

	add_filter('wsf_form_diagnostics', array('WS_Form_Diagnostic_Email', 'register'), 10, 5);
