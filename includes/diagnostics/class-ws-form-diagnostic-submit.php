<?php

	// Exit if accessed directly
	if ( ! defined( 'ABSPATH' ) ) {
		exit;
	}

	class WS_Form_Diagnostic_Submit {

		public static function register($checks, $form, $check_id, $refresh, $context) {

			if(!is_array($checks)) { $checks = array(); }

			$checks[] = array(

				'id' => 'submit',
				'group' => 'structure',
				'group_label' => __('Form', 'ws-form'),
				'label' => __('Submit Button', 'ws-form'),
				'callback' => array(__CLASS__, 'run'),
			);

			return $checks;
		}

		public static function run($form, $check, $refresh, $context) {

			$fields = WS_Form_Common::get_fields_from_form($form, true);
			$field_types = WS_Form_Config::get_field_types_flat();
			$submit_fields = array();
			$unavailable_fields = array();
			$has_submit = false;

			if(is_array($fields)) {

				foreach($fields as $field) {

					if(!is_object($field) || empty($field->type)) { continue; }

					$field_type = (string) $field->type;

					if(!WS_Form_Diagnostic::is_submit_button_type($field_type, $field_types)) { continue; }

					$field_id = isset($field->id) ? absint($field->id) : 0;
					$field_label = isset($field->label) ? trim((string) $field->label) : '';

					if(($field_type !== 'submit') && (!is_array($field_types) || !isset($field_types[$field_type]))) {

						$display = ($field_label !== '') ? $field_label : $field_type;

						if($field_id > 0) {

							/* translators: %1$s: field label, %2$u: field ID */
							$display = sprintf(__('%1$s (ID: %2$u)', 'ws-form'), $display, $field_id);
						}

						$unavailable_fields[] = $display;
						continue;
					}

					if($field_type === 'submit') {

						$has_submit = true;
						$display = ($field_label !== '') ? $field_label : __('Submit', 'ws-form');

					} else {

						if($field_type === 'wc_add_to_cart') { $has_submit = true; }

						$type_label = (isset($field_types[$field_type]['label']) && (trim((string) $field_types[$field_type]['label']) !== '')) ? trim((string) $field_types[$field_type]['label']) : '';

						if(($type_label !== '') && ($field_label !== '') && (strcasecmp($field_label, $type_label) !== 0)) {

							$display = $type_label . ' - ' . $field_label;

						} elseif($field_label !== '') {

							$display = $field_label;

						} elseif($type_label !== '') {

							$display = $type_label;

						} else {

							$display = __('Submit', 'ws-form');
						}
					}

					if($field_id > 0) {

						/* translators: %1$s: field label, %2$u: field ID */
						$display = sprintf(__('%1$s (ID: %2$u)', 'ws-form'), $display, $field_id);
					}

					$submit_fields[] = $display;
				}
			}

			if(count($submit_fields) > 0) {

				return array(

					'status' => 'pass',
					'message' => $has_submit ? __('A submit button is on the form.', 'ws-form') : __('A checkout button is on the form.', 'ws-form'),
					'details' => array(

						array(

							'label' => (count($submit_fields) === 1) ? __('Field', 'ws-form') : __('Fields', 'ws-form'),
							'value' => implode(', ', $submit_fields),
						),
					),
				);
			}

			if(count($unavailable_fields) > 0) {

				return array(

					'status' => 'error',
					'message' => __('A checkout button on this form requires an active and configured add-on.', 'ws-form'),
					'details' => array(

						array(

							'label' => (count($unavailable_fields) === 1) ? __('Field', 'ws-form') : __('Fields', 'ws-form'),
							'value' => implode(', ', $unavailable_fields),
						),
					),
					'fixes' => array(

						array(

							'type' => 'url',
							'url' => WS_Form_Common::get_admin_url('ws-form-settings'),
							'label' => __('Settings', 'ws-form'),
						),
						array(

							'type' => 'add_field',
							'field_type' => 'submit',
							'label' => __('Add Submit Button', 'ws-form'),
						),
					),
				);
			}

			$sections = WS_Form_Common::get_sections_from_form($form, true);

			if(!is_array($sections) || (count($sections) === 0)) {

				return array(

					'status' => 'error',
					'message' => __('This form has no section to add a submit button to.', 'ws-form'),
				);
			}

			return array(

				'status' => 'error',
				'message' => __('No submit button was found.', 'ws-form'),
				'fix' => array(

					'type' => 'add_field',
					'field_type' => 'submit',
					'label' => __('Add Submit Button', 'ws-form'),
				),
			);
		}
	}

	add_filter('wsf_form_diagnostics', array('WS_Form_Diagnostic_Submit', 'register'), 10, 5);
